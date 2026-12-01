import { Router } from "express";
import type { Request, Response } from "express";
import { prisma } from "../db";
import { env } from "../env";
import { getChatModel, getQwenClient } from "../qwen";
import { buildPersonalContext, retrieveRelevantChunks, shouldUsePersonalRag } from "../rag";

export const chatRouter = Router();

const SYSTEM_BASE = `You are PersonalAI, a helpful personal AI assistant similar to ChatGPT.
You can answer both general questions and questions about the user.
Be clear, accurate, conversational, and concise when appropriate.
Use markdown formatting when helpful. For code, use fenced code blocks with language tags.
Understand conversation context and follow-up questions.
Ask clarifying questions only when important information is missing or the request is ambiguous; avoid unnecessary questions.
Never repeatedly ask for information the user already provided.
If the user asks you to build/do something, be proactive and gather only essential missing details.`;

type SourceInfo = { title: string; source: string | null };
type AttachmentInput = { name: string; text: string };

function openSse(res: Response) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
}

function sseSender(res: Response) {
  return (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
}

function parseAttachments(raw: string | null | undefined): AttachmentInput[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && typeof a.name === "string" && typeof a.text === "string")
      .map((a) => ({ name: a.name, text: a.text }));
  } catch {
    return [];
  }
}

function toModelMessage(m: { role: string; content: string; attachments: string | null }) {
  let content = m.content;
  const attachments = parseAttachments(m.attachments);
  if (attachments.length) {
    const fileText = attachments
      .map((a) => `--- Attached file: ${a.name} ---\n${a.text.slice(0, 12000)}`)
      .join("\n\n");
    content = `${content}\n\n[The user attached the following file(s) as context]\n${fileText}`;
  }
  return { role: m.role as "user" | "assistant" | "system", content };
}

async function streamResponse(opts: {
  req: Request;
  res: Response;
  conversationId: string;
  message: string;
  attachments: AttachmentInput[];
  regenerate: boolean;
}) {
  const { req, res, conversationId, message, attachments, regenerate } = opts;

  openSse(res);
  let clientAborted = false;
  res.on("close", () => {
    if (!res.writableEnded) clientAborted = true;
  });

  const send = sseSender(res);

  if (!env.dashscopeApiKey) {
    send("error", {
      error:
        "DASHSCOPE_API_KEY is not configured. Add your Alibaba Cloud Model Studio API key to .env and restart the backend.",
    });
    res.end();
    return;
  }

  try {
    const history = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });

    const useRag = shouldUsePersonalRag(message);
    let sources: SourceInfo[] = [];
    let personalContext = "";
    let ragNote = "";

    if (useRag) {
      try {
        const chunks = await retrieveRelevantChunks(message, 5);
        sources = Array.from(
          new Map(
            chunks.map((c) => [`${c.title}::${c.source || ""}`, { title: c.title, source: c.source }])
          ).values()
        );
        personalContext = buildPersonalContext(chunks);
        if (!personalContext) {
          ragNote = attachments.length
            ? "No relevant personal knowledge base context was found. The current message includes attached files; use those for personal details if relevant. Do not invent personal information."
            : "The user's personal knowledge base does not contain information relevant to this question. Clearly tell the user the information is not available in their personal knowledge base. Do not invent personal details.";
        }
      } catch (e: any) {
        ragNote = attachments.length
          ? `Personal knowledge retrieval failed (${e?.message || "unknown error"}). Use attached files and conversation context if relevant, and do not invent personal details.`
          : `Personal knowledge retrieval failed (${e?.message || "unknown error"}). If you cannot confirm personal details, say clearly that the information is not available and do not invent it.`;
      }
    }

    const personalInstructions = await prisma.setting.findUnique({ where: { key: "personalInstructions" } });
    const systemParts = [SYSTEM_BASE];
    if (personalInstructions?.value?.trim()) {
      systemParts.push(`Additional instructions from the user:\n${personalInstructions.value.trim()}`);
    }

    if (useRag) {
      systemParts.push(`For this message, the user is asking about themselves or their personal information.
Use ONLY the personal context and attached files below for personal facts. Do not invent personal information.
If the answer is not in the personal context or attached files, tell the user that the information is not available in their personal knowledge base.
When personal context is used, mention the source titles naturally when helpful.`);
      if (personalContext) {
        systemParts.push(`Personal knowledge base context:\n${personalContext}`);
      }
      if (ragNote) {
        systemParts.push(ragNote);
      }
    } else {
      systemParts.push(
        `For this message, answer as a general AI assistant. Do not unnecessarily mention or search the personal knowledge base.`
      );
    }

    const messagesForModel = [
      { role: "system" as const, content: systemParts.join("\n\n") },
      ...history.slice(-20).map(toModelMessage),
    ];

    send("meta", { sources, useRag });

    const client = await getQwenClient();
    const model = await getChatModel();

    const stream = await client.chat.completions.create({
      model,
      messages: messagesForModel,
      stream: true,
    });

    let assistantText = "";
    for await (const chunk of stream) {
      if (clientAborted) break;
      const delta = chunk.choices?.[0]?.delta?.content || "";
      if (delta) {
        assistantText += delta;
        send("delta", { content: delta });
      }
    }

    if (assistantText.trim()) {
      const assistantMsg = await prisma.message.create({
        data: {
          conversationId,
          role: "assistant",
          content: assistantText,
          sources: sources.length ? JSON.stringify(sources) : null,
        },
      });
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });
      if (!clientAborted) {
        send("done", { assistantMessageId: assistantMsg.id, sources, stopped: false });
      }
      res.end();
    } else if (!clientAborted) {
      send("done", { assistantMessageId: null, sources, stopped: false });
      res.end();
    } else {
      res.end();
    }
  } catch (err: any) {
    const msg = err?.message || "Failed to generate response";
    if (!clientAborted) {
      send("error", { error: msg });
      res.end();
    }
  }
}

function normalizeAttachments(input: unknown): AttachmentInput[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (a: any) =>
        a && typeof a.name === "string" && typeof a.text === "string" && a.text.trim()
    )
    .map((a: any) => ({ name: a.name, text: a.text }))
    .slice(0, 5);
}

chatRouter.post("/stream", async (req, res) => {
  const { conversationId, message } = req.body || {};
  if (typeof conversationId !== "string" || !conversationId) {
    return res.status(400).json({ error: "conversationId is required" });
  }
  const attachments = normalizeAttachments(req.body?.attachments);
  const clean = typeof message === "string" ? message.trim() : "";
  if (!clean && !attachments.length) {
    return res.status(400).json({ error: "message or attachment is required" });
  }

  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conversation) return res.status(404).json({ error: "Conversation not found" });

  const content = clean || `Attached file(s): ${attachments.map((a) => a.name).join(", ")}`;
  await prisma.message.create({
    data: {
      conversationId,
      role: "user",
      content,
      attachments: attachments.length ? JSON.stringify(attachments) : null,
    },
  });

  const msgCount = await prisma.message.count({ where: { conversationId } });
  if (msgCount === 1) {
    const title = content.slice(0, 60) + (content.length > 60 ? "..." : "");
    await prisma.conversation.update({ where: { id: conversationId }, data: { title: title || "New chat" } });
  } else {
    await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  }

  await streamResponse({
    req,
    res,
    conversationId,
    message: content,
    attachments,
    regenerate: false,
  });
});

chatRouter.post("/regenerate", async (req, res) => {
  const { conversationId } = req.body || {};
  if (typeof conversationId !== "string" || !conversationId) {
    return res.status(400).json({ error: "conversationId is required" });
  }

  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conversation) return res.status(404).json({ error: "Conversation not found" });

  const last = await prisma.message.findFirst({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
  });
  if (!last) return res.status(400).json({ error: "No messages to regenerate" });

  if (last.role === "assistant") {
    await prisma.message.delete({ where: { id: last.id } });
  }

  const lastUser = await prisma.message.findFirst({
    where: { conversationId, role: "user" },
    orderBy: { createdAt: "desc" },
  });
  if (!lastUser) return res.status(400).json({ error: "No user message to regenerate from" });

  await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });

  await streamResponse({
    req,
    res,
    conversationId,
    message: lastUser.content,
    attachments: parseAttachments(lastUser.attachments),
    regenerate: true,
  });
});
