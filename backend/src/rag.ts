import path from "path";
import fs from "fs/promises";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { prisma } from "./db";
import { getEmbeddingModel, getQwenClient } from "./qwen";
import { chunkText, cosineSimilarity } from "./utils/text";

export type RetrievedChunk = {
  content: string;
  title: string;
  source: string | null;
  score: number;
  knowledgeItemId: string;
};

export async function extractTextFromFile(filePath: string, originalName: string): Promise<string> {
  const ext = path.extname(originalName).toLowerCase();
  const buf = await fs.readFile(filePath);
  if (ext === ".pdf") {
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try {
      const data = await parser.getText();
      return data.text || "";
    } finally {
      await parser.destroy().catch(() => {});
    }
  }
  if (ext === ".docx") {
    const result = await mammoth.extractRawText({ buffer: buf });
    return result.value || "";
  }
  if (ext === ".txt" || ext === ".md" || ext === ".markdown") {
    return buf.toString("utf-8");
  }
  throw new Error(`Unsupported file type: ${ext}`);
}

async function embedTexts(texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  const client = await getQwenClient();
  const model = await getEmbeddingModel();
  const embeddings: number[][] = [];
  // Batch to avoid oversized requests
  const batchSize = 8;
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const res = await client.embeddings.create({
      model,
      input: batch,
      encoding_format: "float",
    });
    const sorted = [...res.data].sort((a, b) => a.index - b.index);
    for (const item of sorted) embeddings.push(item.embedding as number[]);
  }
  return embeddings;
}

export async function createKnowledgeItem(input: {
  type: "note" | "document";
  title: string;
  content: string;
  source?: string | null;
}) {
  const content = input.content.trim();
  if (!content) throw new Error("Content is empty");
  const item = await prisma.knowledgeItem.create({
    data: {
      type: input.type,
      title: input.title.trim() || "Untitled",
      content,
      source: input.source || null,
    },
  });
  await indexKnowledgeItem(item.id, content);
  return item;
}

export async function indexKnowledgeItem(knowledgeItemId: string, content: string) {
  await prisma.knowledgeChunk.deleteMany({ where: { knowledgeItemId } });
  const chunks = chunkText(content);
  if (!chunks.length) return;
  const embeddings = await embedTexts(chunks);
  for (let i = 0; i < chunks.length; i++) {
    await prisma.knowledgeChunk.create({
      data: {
        knowledgeItemId,
        content: chunks[i],
        embedding: JSON.stringify(embeddings[i] || []),
        chunkIndex: i,
      },
    });
  }
}

export async function updateKnowledgeItem(id: string, data: { title?: string; content?: string }) {
  const existing = await prisma.knowledgeItem.findUnique({ where: { id } });
  if (!existing) throw new Error("Knowledge item not found");
  const title = data.title?.trim() || existing.title;
  const content = data.content !== undefined ? data.content.trim() : existing.content;
  if (!content) throw new Error("Content is empty");
  const item = await prisma.knowledgeItem.update({
    where: { id },
    data: { title, content },
  });
  if (data.content !== undefined) {
    await indexKnowledgeItem(id, content);
  }
  return item;
}

export async function deleteKnowledgeItem(id: string) {
  await prisma.knowledgeItem.delete({ where: { id } });
}

export async function retrieveRelevantChunks(query: string, limit = 5): Promise<RetrievedChunk[]> {
  const q = query.trim();
  if (!q) return [];
  const [queryEmbedding] = await embedTexts([q]);
  if (!queryEmbedding) return [];
  const chunks = await prisma.knowledgeChunk.findMany({
    include: { knowledgeItem: { select: { id: true, title: true, source: true } } },
  });
  const scored = chunks
    .map((c) => {
      let emb: number[] = [];
      try { emb = JSON.parse(c.embedding); } catch { emb = []; }
      return {
        content: c.content,
        title: c.knowledgeItem.title,
        source: c.knowledgeItem.source,
        score: cosineSimilarity(queryEmbedding, emb),
        knowledgeItemId: c.knowledgeItemId,
      };
    })
    .filter((c) => c.score > 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored;
}

export function shouldUsePersonalRag(message: string): boolean {
  const m = message.toLowerCase().replace(/\s+/g, " ").trim();
  const personalTopic =
    "(name|age|bio|biography|education|college|university|school|degree|skill|skills|programming language|programming languages|project|projects|experience|work experience|job|career|achievement|achievements|award|awards|interest|interests|hobby|hobbies|goal|goals|dream|dreams|ambition|background|resume|cv|portfolio|profile|contact|email|phone|location|city|country|nationality|family|birthday|favorite|favourite|likes|dislikes|pet|pets|food|music|movie|movies|book|books|language|languages|relationship|partner|wife|husband|children|kids)";
  const patterns = [
    /\b(about me|who am i|tell me about myself|describe me|what do you know about me|do you know me|my profile|personal profile|personal information|personal details)\b/,
    new RegExp(`\\bmy ${personalTopic}\\b`),
    new RegExp(`\\b(what|which|where|when|who|how) (is|are|was|were|do|did|does) my ${personalTopic}\\b`),
    /\b(where did i (study|work|go to school|graduate)|what did i (study|build|work on)|what are my)\b/,
    /\b(how old am i|where do i live|what do i do( for a living)?|who is my)\b/,
    /\bdo i (know|have|like|work|study|live)\b/,
    /\b(my|mine|myself)\b.*\b(knowledge base|documents|notes)\b/,
  ];
  return patterns.some((p) => p.test(m));
}

export function buildPersonalContext(chunks: RetrievedChunk[]): string {
  if (!chunks.length) return "";
  return chunks
    .map((c, i) => `Source ${i + 1}: ${c.title}${c.source ? ` (${c.source})` : ""}\n${c.content}`)
    .join("\n\n---\n\n");
}
