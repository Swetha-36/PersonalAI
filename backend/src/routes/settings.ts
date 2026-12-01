import { Router } from "express";
import { prisma } from "../db";
import { env } from "../env";
import { getQwenClient, getModelConfig } from "../qwen";

export const settingsRouter = Router();

settingsRouter.get("/", async (_req, res) => {
  const cfg = await getModelConfig();
  const personalInstructions = await prisma.setting.findUnique({ where: { key: "personalInstructions" } });
  res.json({
    qwenModel: cfg.model,
    qwenEmbeddingModel: cfg.embeddingModel,
    qwenBaseUrl: cfg.baseUrl,
    personalInstructions: personalInstructions?.value || "",
    hasApiKey: !!env.dashscopeApiKey,
  });
});

settingsRouter.put("/", async (req, res) => {
  const { qwenModel, qwenEmbeddingModel, qwenBaseUrl, personalInstructions } = req.body || {};
  const updates: [string, string][] = [];
  if (typeof qwenModel === "string" && qwenModel.trim()) updates.push(["qwenModel", qwenModel.trim()]);
  if (typeof qwenEmbeddingModel === "string" && qwenEmbeddingModel.trim()) updates.push(["qwenEmbeddingModel", qwenEmbeddingModel.trim()]);
  if (typeof qwenBaseUrl === "string" && qwenBaseUrl.trim()) updates.push(["qwenBaseUrl", qwenBaseUrl.trim()]);
  if (typeof personalInstructions === "string") updates.push(["personalInstructions", personalInstructions]);
  for (const [key, value] of updates) {
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  const cfg = await getModelConfig();
  const pi = await prisma.setting.findUnique({ where: { key: "personalInstructions" } });
  res.json({
    qwenModel: cfg.model,
    qwenEmbeddingModel: cfg.embeddingModel,
    qwenBaseUrl: cfg.baseUrl,
    personalInstructions: pi?.value || "",
    hasApiKey: !!env.dashscopeApiKey,
  });
});

settingsRouter.get("/status", async (_req, res) => {
  if (!env.dashscopeApiKey) {
    return res.json({ ok: false, message: "DASHSCOPE_API_KEY is not configured." });
  }
  try {
    const client = await getQwenClient();
    const { model } = await getModelConfig();
    // lightweight check
    await client.chat.completions.create({
      model,
      messages: [{ role: "user", content: "Reply with OK." }],
      max_tokens: 5,
    });
    res.json({ ok: true, message: "Connected to Qwen API." });
  } catch (err: any) {
    res.json({ ok: false, message: err?.message || "Failed to connect to Qwen API." });
  }
});
