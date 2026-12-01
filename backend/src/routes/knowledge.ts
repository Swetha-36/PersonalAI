import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import os from "os";
import { prisma } from "../db";
import { createKnowledgeItem, deleteKnowledgeItem, extractTextFromFile, updateKnowledgeItem } from "../rag";

export const knowledgeRouter = Router();
const upload = multer({ dest: path.join(os.tmpdir(), "personalai-uploads") });

knowledgeRouter.get("/", async (_req, res) => {
  const items = await prisma.knowledgeItem.findMany({
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { chunks: true } } },
  });
  res.json(items);
});

knowledgeRouter.post("/", async (req, res) => {
  try {
    const { title, content, type } = req.body || {};
    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ error: "Content is required" });
    }
    const item = await createKnowledgeItem({
      type: type === "document" ? "document" : "note",
      title: typeof title === "string" && title.trim() ? title : "Personal note",
      content,
    });
    res.json(item);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to create knowledge item" });
  }
});

knowledgeRouter.post("/upload", upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: "File is required" });
  try {
    const text = await extractTextFromFile(file.path, file.originalname);
    if (!text.trim()) return res.status(400).json({ error: "No text could be extracted from file" });
    const item = await createKnowledgeItem({
      type: "document",
      title: file.originalname,
      content: text,
      source: file.originalname,
    });
    res.json(item);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to upload document" });
  } finally {
    await fs.unlink(file.path).catch(() => {});
  }
});

knowledgeRouter.put("/:id", async (req, res) => {
  try {
    const { title, content } = req.body || {};
    const item = await updateKnowledgeItem(req.params.id, {
      title: typeof title === "string" ? title : undefined,
      content: typeof content === "string" ? content : undefined,
    });
    res.json(item);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to update knowledge item" });
  }
});

knowledgeRouter.delete("/:id", async (req, res) => {
  try {
    await deleteKnowledgeItem(req.params.id);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to delete knowledge item" });
  }
});
