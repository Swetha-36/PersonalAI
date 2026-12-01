import { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, Paperclip, Square, X } from "lucide-react";
import { api } from "../api";
import type { Attachment } from "../types";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: (text: string, attachments: Attachment[]) => Promise<boolean> | boolean;
  onStop: () => void;
  streaming: boolean;
};

export function Composer({ value, onChange, onSend, onStop, streaming }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => {
    if (!streaming) textareaRef.current?.focus();
  }, [streaming]);

  const submit = async () => {
    if (streaming || uploading || sending) return;
    const text = value.trim();
    if (!text && attachments.length === 0) return;
    setSending(true);
    try {
      const ok = await onSend(text, attachments);
      if (ok) {
        setAttachments([]);
        setFileError(null);
      }
    } finally {
      setSending(false);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setFileError(null);
    setUploading(true);
    for (const file of Array.from(files)) {
      if (file.size > 15 * 1024 * 1024) {
        setFileError(`${file.name} is larger than 15 MB.`);
        continue;
      }
      try {
        const result = await api.extractFile(file);
        setAttachments((prev) => [
          ...prev,
          {
            id:
              typeof crypto !== "undefined" && "randomUUID" in crypto
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random()}`,
            name: result.name,
            text: result.text,
          },
        ]);
      } catch (err: any) {
        setFileError(err?.message || `Could not read ${file.name}.`);
      }
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="shrink-0 bg-gradient-to-t from-app via-app to-transparent px-3 pb-3 pt-2 sm:px-5 sm:pb-5">
      <div className="mx-auto w-full max-w-3xl">
        {fileError && (
          <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">
            <span>{fileError}</span>
            <button onClick={() => setFileError(null)} aria-label="Dismiss">
              <X size={13} />
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-line bg-surface p-2 shadow-[0_8px_30px_rgba(15,23,42,0.08)] transition focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/10">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-1 pb-2 pt-1">
              {attachments.map((attachment) => (
                <span
                  key={attachment.id}
                  className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-line bg-surface2 px-2 py-1 text-[11px] text-muted"
                  title={attachment.name}
                >
                  <Paperclip size={11.5} className="shrink-0" />
                  <span className="truncate">{attachment.name}</span>
                  <button
                    onClick={() =>
                      setAttachments((prev) => prev.filter((a) => a.id !== attachment.id))
                    }
                    className="rounded p-0.5 hover:bg-surface3 hover:text-ink"
                    aria-label={`Remove ${attachment.name}`}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit();
              }
            }}
            rows={1}
            placeholder="Message PersonalAI…"
            className="max-h-[200px] min-h-[44px] w-full resize-none bg-transparent px-2 py-2.5 text-[14.5px] leading-relaxed outline-none placeholder:text-muted/80"
          />

          <div className="flex items-center justify-between gap-2 px-1 pb-0.5 pt-1">
            <div className="flex items-center gap-1">
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.txt,.docx,.md,.markdown"
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-ink disabled:opacity-50"
                title="Attach a file (PDF, TXT, DOCX, MD)"
              >
                {uploading ? <Loader2 size={17} className="animate-spin" /> : <Paperclip size={17} />}
              </button>
              <span className="hidden text-[10.5px] text-muted sm:inline">
                {uploading ? "Reading file…" : "Attach a document"}
              </span>
            </div>

            {streaming ? (
              <button
                onClick={onStop}
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface2 text-ink transition hover:bg-surface3"
                title="Stop generating"
                aria-label="Stop generating"
              >
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={() => void submit()}
                disabled={(!value.trim() && attachments.length === 0) || uploading || sending}
                className="grid h-8 w-8 place-items-center rounded-full bg-accent text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                title="Send message"
                aria-label="Send message"
              >
                {sending ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={17} strokeWidth={2.4} />}
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-center gap-1 text-center text-[10.5px] text-muted">
          <span>PersonalAI can make mistakes. Personal answers come from your local knowledge base.</span>
        </div>
      </div>
    </div>
  );
}
