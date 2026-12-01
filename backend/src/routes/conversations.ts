import { Router } from "express";
import { prisma } from "../db";

export const conversationsRouter = Router();

conversationsRouter.get("/", async (_req, res) => {
  const conversations = await prisma.conversation.findMany({
    orderBy: { updatedAt: "desc" },
    include: { messages: { take: 1, orderBy: { createdAt: "desc" } } },
  });
  res.json(conversations);
});

conversationsRouter.delete("/", async (_req, res) => {
  await prisma.conversation.deleteMany({});
  res.json({ ok: true });
});

conversationsRouter.post("/", async (req, res) => {
  const title = typeof req.body?.title === "string" && req.body.title.trim() ? req.body.title.trim() : "New chat";
  const conv = await prisma.conversation.create({ data: { title } });
  res.json(conv);
});

conversationsRouter.get("/:id", async (req, res) => {
  const conv = await prisma.conversation.findUnique({
    where: { id: req.params.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conv) return res.status(404).json({ error: "Conversation not found" });
  res.json(conv);
});

conversationsRouter.patch("/:id", async (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  if (!title) return res.status(400).json({ error: "Title is required" });
  const conv = await prisma.conversation.update({ where: { id: req.params.id }, data: { title } });
  res.json(conv);
});

conversationsRouter.delete("/:id", async (req, res) => {
  await prisma.conversation.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

conversationsRouter.post("/:id/clear", async (req, res) => {
  await prisma.message.deleteMany({ where: { conversationId: req.params.id } });
  await prisma.conversation.update({ where: { id: req.params.id }, data: { updatedAt: new Date() } });
  res.json({ ok: true });
});
