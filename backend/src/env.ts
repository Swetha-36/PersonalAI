import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

export const env = {
  port: Number(process.env.PORT || 3001),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  dashscopeApiKey: process.env.DASHSCOPE_API_KEY || "",
  qwenBaseUrl:
    process.env.QWEN_BASE_URL ||
    "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
  qwenModel: process.env.QWEN_MODEL || "qwen-plus",
  qwenEmbeddingModel: process.env.QWEN_EMBEDDING_MODEL || "text-embedding-v3",
  databaseUrl:
    process.env.DATABASE_URL || `file:${path.resolve(__dirname, "../../database/personalai.db").replace(/\\/g, "/")}`,
};
