import OpenAI from "openai";
import { env } from "./env";
import { prisma } from "./db";

export async function getModelConfig() {
  const [model, embeddingModel, baseUrl] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "qwenModel" } }),
    prisma.setting.findUnique({ where: { key: "qwenEmbeddingModel" } }),
    prisma.setting.findUnique({ where: { key: "qwenBaseUrl" } }),
  ]);
  return {
    model: model?.value || env.geminiModel,
    embeddingModel: embeddingModel?.value || env.geminiEmbeddingModel,
    baseUrl: baseUrl?.value || env.geminiBaseUrl,
  };
}

export async function getQwenClient() {
  const { baseUrl } = await getModelConfig();
  return new OpenAI({
    apiKey: env.googleApiKey,
    baseURL: baseUrl,
  });
}

export async function getChatModel() {
  const { model } = await getModelConfig();
  return model;
}

export async function getEmbeddingModel() {
  const { embeddingModel } = await getModelConfig();
  return embeddingModel;
}
