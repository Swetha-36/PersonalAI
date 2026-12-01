import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import os from "os";
import { extractTextFromFile } from "../rag";

export const filesRouter = Router();
const upload = multer({ dest: path.join(os.tmpdir(), "personalai-chat-uploads") });

filesRouter.post("/extract", upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: "File is required" });
  try {
    const text = await extractTextFromFile(file.path, file.originalname);
    const trimmed = text.trim();
    if (!trimmed) return res.status(400).json({ error: "No text could be extracted from file" });
    res.json({
      name: file.originalname,
      text: trimmed.length > 30000 ? trimmed.slice(0, 30000) + "\n\n[File truncated]" : trimmed,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to extract text" });
  } finally {
    await fs.unlink(file.path).catch(() => {});
  }
});
