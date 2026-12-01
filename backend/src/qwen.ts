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
    model: model?.value || env.qwenModel,
    embeddingModel: embeddingModel?.value || env.qwenEmbeddingModel,
    baseUrl: baseUrl?.value || env.qwenBaseUrl,
  };
}

export async function getQwenClient() {
  const { baseUrl } = await getModelConfig();
  return new OpenAI({
    apiKey: env.dashscopeApiKey,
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
