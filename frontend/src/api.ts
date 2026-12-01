import type { Attachment, Conversation, KnowledgeItem, Message, SettingsData, SourceInfo } from "./types";

const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: options?.body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    ...options,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  listConversations: () => request<Conversation[]>("/conversations"),
  createConversation: (title?: string) =>
    request<Conversation>("/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  getConversation: (id: string) => request<Conversation>(`/conversations/${id}`),
  renameConversation: (id: string, title: string) =>
    request<Conversation>(`/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (id: string) =>
    request<{ ok: boolean }>(`/conversations/${id}`, { method: "DELETE" }),
  clearAllConversations: () =>
    request<{ ok: boolean }>("/conversations", { method: "DELETE" }),

  listKnowledge: () => request<KnowledgeItem[]>("/knowledge"),
  createKnowledge: (title: string, content: string) =>
    request<KnowledgeItem>("/knowledge", {
      method: "POST",
      body: JSON.stringify({ title, content, type: "note" }),
    }),
  updateKnowledge: (id: string, title: string, content: string) =>
    request<KnowledgeItem>(`/knowledge/${id}`, {
      method: "PUT",
      body: JSON.stringify({ title, content }),
    }),
  deleteKnowledge: (id: string) =>
    request<{ ok: boolean }>(`/knowledge/${id}`, { method: "DELETE" }),
  uploadKnowledge: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<KnowledgeItem>("/knowledge/upload", { method: "POST", body: fd });
  },

  getSettings: () => request<SettingsData>("/settings"),
  saveSettings: (data: Partial<SettingsData>) =>
    request<SettingsData>("/settings", { method: "PUT", body: JSON.stringify(data) }),
  getApiStatus: () => request<{ ok: boolean; message: string }>("/settings/status"),

  extractFile: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{ name: string; text: string }>("/files/extract", {
      method: "POST",
      body: fd,
    });
  },
};

type StreamHandlers = {
  onMeta?: (meta: { sources: SourceInfo[]; useRag: boolean }) => void;
  onDelta?: (content: string) => void;
  onDone?: (data: { assistantMessageId: string | null; sources: SourceInfo[]; stopped?: boolean }) => void;
  onError?: (message: string) => void;
};

async function streamRequest(
  path: string,
  body: unknown,
  signal: AbortSignal,
  handlers: StreamHandlers
) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok || !res.body) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      message = data?.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processBlock = (block: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    let data: any = null;
    try {
      data = JSON.parse(dataLines.join("\n"));
    } catch {
      return;
    }
    if (event === "meta") handlers.onMeta?.(data);
    else if (event === "delta") handlers.onDelta?.(data.content || "");
    else if (event === "done") handlers.onDone?.(data);
    else if (event === "error") handlers.onError?.(data.error || "Unknown error");
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      if (block.trim()) processBlock(block);
    }
  }
  if (buffer.trim()) processBlock(buffer);
}

export function streamChat(
  args: { conversationId: string; message: string; attachments: Attachment[] },
  signal: AbortSignal,
  handlers: StreamHandlers
) {
  return streamRequest("/chat/stream", args, signal, handlers);
}

export function regenerateChat(
  args: { conversationId: string },
  signal: AbortSignal,
  handlers: StreamHandlers
) {
  return streamRequest("/chat/regenerate", args, signal, handlers);
}

export function parseSources(message: Message): SourceInfo[] {
  if (!message.sources) return [];
  if (Array.isArray(message.sources)) return message.sources;
  try {
    const parsed = JSON.parse(message.sources);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseAttachments(message: Message): Attachment[] {
  if (!message.attachments) return [];
  if (Array.isArray(message.attachments)) return message.attachments;
  try {
    const parsed = JSON.parse(message.attachments);
    return Array.isArray(parsed)
      ? parsed
          .filter((a: any) => a && typeof a.name === "string")
          .map((a: any) => ({ id: `${a.name}-${Math.random()}`, name: a.name, text: a.text || "" }))
      : [];
  } catch {
    return [];
  }
}
