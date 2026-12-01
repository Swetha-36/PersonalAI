export type Role = "user" | "assistant" | "system";

export interface SourceInfo {
  title: string;
  source: string | null;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  sources?: SourceInfo[] | string | null;
  attachments?: Attachment[] | string | null;
  createdAt?: string;
  pending?: boolean;
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: Message[];
}

export interface KnowledgeItem {
  id: string;
  type: "note" | "document" | string;
  title: string;
  content: string;
  source: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { chunks: number };
}

export interface SettingsData {
  qwenModel: string;
  qwenEmbeddingModel: string;
  qwenBaseUrl: string;
  personalInstructions: string;
  hasApiKey: boolean;
}

export interface Attachment {
  id: string;
  name: string;
  text: string;
}
