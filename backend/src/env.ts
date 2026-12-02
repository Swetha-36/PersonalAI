import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

export const env = {
  port: Number(process.env.PORT || 3001),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  googleApiKey:
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.DASHSCOPE_API_KEY ||
    "",
  geminiBaseUrl:
    process.env.GEMINI_BASE_URL ||
    process.env.QWEN_BASE_URL ||
    "https://generativelanguage.googleapis.com/v1beta/openai/",
  geminiModel:
    process.env.GEMINI_MODEL || process.env.QWEN_MODEL || "gemini-3.5-flash",
  geminiEmbeddingModel:
    process.env.GEMINI_EMBEDDING_MODEL ||
    process.env.QWEN_EMBEDDING_MODEL ||
    "gemini-embedding-001",
  databaseUrl:
    process.env.DATABASE_URL || `file:${path.resolve(__dirname, "../../database/personalai.db").replace(/\\/g, "/")}`,
};
