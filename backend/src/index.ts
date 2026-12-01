import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { env } from "./env";
import { prisma } from "./db";
import { conversationsRouter } from "./routes/conversations";
import { chatRouter } from "./routes/chat";
import { knowledgeRouter } from "./routes/knowledge";
import { settingsRouter } from "./routes/settings";
import { filesRouter } from "./routes/files";

const app = express();

app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.use("/api/conversations", conversationsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/knowledge", knowledgeRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/files", filesRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err?.message || "Internal server error" });
});

async function main() {
  // Ensure DB directory exists
  const dbDir = path.resolve(__dirname, "../../database");
  fs.mkdirSync(dbDir, { recursive: true });

  // Basic DB connectivity check
  await prisma.$connect();

  app.listen(env.port, () => {
    console.log(`PersonalAI backend listening on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error("Failed to start backend", err);
  process.exit(1);
});
