# PersonalAI

A local-first ChatGPT-style assistant with a personal knowledge base (RAG), built with React, TypeScript, Express, Prisma, SQLite, and the Qwen API.

## What it does

- Answers general questions with Qwen, like ChatGPT.
- Answers questions about you using your personal knowledge base.
- Streams responses, renders Markdown and highlighted code, and supports stop / copy / regenerate.
- Saves conversations, messages, sources, and knowledge locally in SQLite.
- Supports PDF, TXT, DOCX, and Markdown documents.
- Includes dark/light mode, model settings, API status, personal instructions, and chat history management.

## Requirements

- Windows PC
- Node.js 20+ (tested with Node.js 22)
- An Alibaba Cloud Model Studio (DashScope) API key

## Setup

1. Open `.env` in the project root and add your API key:

```env
DASHSCOPE_API_KEY=your_key_here
QWEN_BASE_URL=https://dashscope-intl.aliyuncs.com/compatible-mode/v1
QWEN_MODEL=qwen-plus
QWEN_EMBEDDING_MODEL=text-embedding-v3
```

Use the China endpoint `https://dashscope.aliyuncs.com/compatible-mode/v1` if your account is in mainland China.

2. Double-click **`start-personalai.bat`**.

The script installs dependencies when needed, generates the Prisma client, applies the local database migration, starts both servers, and opens the browser.

- Frontend: <http://localhost:5173>
- Backend: <http://localhost:3001>
- Database: `database/personalai.db`

## Manual start

```powershell
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev
```

## Personal knowledge base

Open **Knowledge base** in the sidebar. Add a note or upload a PDF, TXT, DOCX, or Markdown file. On save:

1. Text is extracted.
2. Text is split into overlapping chunks.
3. Each chunk is embedded with `QWEN_EMBEDDING_MODEL`.
4. Chunks and embeddings are stored in local SQLite.

When you ask a personal question, relevant chunks are retrieved with cosine similarity and passed to Qwen as context. The assistant is instructed not to invent personal facts and to say when something is not in the knowledge base. Source titles are shown under answers when available.

General questions go straight to Qwen without searching the knowledge base. Mixed questions get both personal context and Qwen reasoning.

## Project structure

```
PersonalAI/
  backend/
    prisma/            Prisma schema and SQLite migrations
    src/
      routes/          chat, conversations, knowledge, files, settings
      rag.ts           extraction, chunking, embeddings, retrieval
      qwen.ts          Qwen client and configurable models
      index.ts         Express server
  frontend/
    src/
      components/      sidebar, chat, composer, settings, knowledge base
      api.ts           REST + SSE client
      App.tsx          application state and layout
  database/            local SQLite data (created at runtime)
  .env                 your API key and Qwen configuration
  start-personalai.bat
```

## Notes

- API keys stay on the backend and are never sent to the browser.
- All personal data, chats, documents, and embeddings stay on your PC.
- Changing the embedding model requires re-saving knowledge items so they can be re-embedded.
- If the API key is missing or invalid, the chat shows a clear error instead of a fake response.
