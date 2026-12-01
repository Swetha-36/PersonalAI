import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Paperclip,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { parseAttachments, parseSources } from "../api";
import type { Message } from "../types";
import { Markdown } from "./Markdown";
import { TypingDots } from "./TypingDots";

type Props = {
  message: Message;
  canRegenerate: boolean;
  onRegenerate: () => void;
};

export function MessageBubble({ message, canRegenerate, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  if (message.role === "user") {
    const attachments = parseAttachments(message);
    return (
      <div className="animate-in flex justify-end">
        <div className="max-w-[88%] sm:max-w-[80%]">
          <div className="rounded-2xl rounded-br-md border border-line/70 bg-surface2 px-4 py-3 text-[14.5px] leading-relaxed">
            {message.content && <div className="whitespace-pre-wrap">{message.content}</div>}
            {attachments.length > 0 && (
              <div className={`flex flex-wrap gap-1.5 ${message.content ? "mt-2.5" : ""}`}>
                {attachments.map((attachment, index) => (
                  <span
                    key={`${attachment.name}-${index}`}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] text-muted"
                    title={attachment.name}
                  >
                    <Paperclip size={12} className="shrink-0" />
                    <span className="truncate">{attachment.name}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const sources = parseSources(message);
  const isStreaming = !!message.pending;

  return (
    <div className="animate-in flex gap-3">
      <div className="mt-0.5 hidden h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#14b88b] to-[#0a7a5d] text-white shadow-sm sm:grid">
        <Sparkles size={15} strokeWidth={2.2} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-[12.5px] font-semibold">PersonalAI</span>
          {isStreaming && <span className="text-[10.5px] text-muted">Generating…</span>}
          {message.error && (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-danger">
              <AlertCircle size={11} /> Error
            </span>
          )}
        </div>

        <div className="text-[14.5px]">
          {message.content ? <Markdown content={message.content} /> : isStreaming ? <TypingDots /> : null}
        </div>

        {sources.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10.5px] font-medium uppercase tracking-wide text-muted">Sources</span>
            {sources.map((source, index) => (
              <span
                key={`${source.title}-${index}`}
                className="inline-flex max-w-[260px] items-center gap-1.5 rounded-md border border-line bg-surface2 px-2 py-1 text-[10.5px] text-muted"
                title={source.source ? `${source.title} · ${source.source}` : source.title}
              >
                <FileText size={11} className="shrink-0 text-accent" />
                <span className="truncate">{source.title}</span>
              </span>
            ))}
          </div>
        )}

        {!isStreaming && message.content && (
          <div className="mt-2 flex items-center gap-1">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted transition hover:bg-surface2 hover:text-ink"
              title="Copy response"
            >
              {copied ? <Check size={12.5} /> : <Copy size={12.5} />}
              {copied ? "Copied" : "Copy"}
            </button>
            {canRegenerate && (
              <button
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted transition hover:bg-surface2 hover:text-ink"
                title="Regenerate response"
              >
                <RotateCcw size={12.5} />
                Regenerate
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
