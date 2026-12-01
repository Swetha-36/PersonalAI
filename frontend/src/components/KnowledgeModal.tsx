import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  FileText,
  FileUp,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  StickyNote,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { KnowledgeItem } from "../types";
import { Modal } from "./Modal";

type EditorState = { id: string | null; title: string; content: string };

const inputClass =
  "w-full rounded-lg border border-line bg-surface2 px-3 py-2 text-[13px] outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/10";

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export function KnowledgeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadItems = async () => {
    setLoading(true);
    try {
      setItems(await api.listKnowledge());
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Could not load the knowledge base.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setEditor(null);
    setUploadMsg(null);
    setError(null);
    setQuery("");
    void loadItems();
  }, [open]);

  const startNew = () => {
    setEditor({ id: null, title: "", content: "" });
    setError(null);
  };

  const startEdit = (item: KnowledgeItem) => {
    setEditor({ id: item.id, title: item.title, content: item.content });
    setError(null);
  };

  const saveEditor = async () => {
    if (!editor) return;
    if (!editor.content.trim()) {
      setError("Content cannot be empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editor.id) {
        await api.updateKnowledge(editor.id, editor.title, editor.content);
      } else {
        await api.createKnowledge(editor.title, editor.content);
      }
      setEditor(null);
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "Could not save this item.");
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item: KnowledgeItem) => {
    if (!window.confirm(`Delete "${item.title}" from your knowledge base?`)) return;
    setError(null);
    try {
      await api.deleteKnowledge(item.id);
      if (editor?.id === item.id) setEditor(null);
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "Could not delete this item.");
    }
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setError(null);
    setUploadMsg(null);
    const fileArray = Array.from(files);
    const failures: string[] = [];
    let success = 0;

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      setUploadMsg(`Reading and indexing ${i + 1} of ${fileArray.length}: ${file.name}`);
      try {
        await api.uploadKnowledge(file);
        success++;
      } catch (err: any) {
        failures.push(`${file.name}: ${err?.message || "upload failed"}`);
      }
    }

    await loadItems();
    setUploading(false);
    setUploadMsg(
      success > 0 ? `Added ${success} file${success === 1 ? "" : "s"} to your knowledge base.` : null
    );
    if (failures.length) setError(failures.join("\n"));
    if (fileRef.current) fileRef.current.value = "";
  };

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q) ||
      (item.source || "").toLowerCase().includes(q)
    );
  });

  const headerActions = (
    <>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".pdf,.txt,.docx,.md,.markdown"
        className="hidden"
        onChange={(e) => void handleUpload(e.target.files)}
      />
      <button
        onClick={startNew}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface2 px-2.5 py-1.5 text-[11px] font-medium transition hover:bg-surface3"
      >
        <Plus size={13} />
        <span className="hidden sm:inline">Add note</span>
      </button>
      <button
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-accent-hover disabled:opacity-60"
      >
        {uploading ? <Loader2 size={13} className="animate-spin" /> : <FileUp size={13} />}
        <span className="hidden sm:inline">Upload</span>
      </button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Personal knowledge base"
      subtitle={`${items.length} item${items.length === 1 ? "" : "s"} stored locally`}
      actions={headerActions}
      maxWidth="max-w-3xl"
    >
      {error && (
        <div className="mb-4 whitespace-pre-wrap rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}
      {uploadMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-[12px] text-accent">
          {uploading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
          {uploadMsg}
        </div>
      )}

      {editor ? (
        <div className="space-y-3">
          <button
            onClick={() => setEditor(null)}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted transition hover:text-ink"
          >
            <ArrowLeft size={13} /> Back to knowledge base
          </button>

          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-muted">Title</span>
            <input
              value={editor.title}
              onChange={(e) => setEditor({ ...editor, title: e.target.value })}
              className={inputClass}
              placeholder="e.g. My professional background"
              autoFocus
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-muted">Content</span>
            <textarea
              value={editor.content}
              onChange={(e) => setEditor({ ...editor, content: e.target.value })}
              rows={14}
              className={`${inputClass} resize-y leading-relaxed`}
              placeholder="Write anything about yourself: biography, education, skills, projects, experience, achievements, interests, hobbies, career goals…"
            />
          </label>

          <p className="text-[10.5px] leading-relaxed text-muted">
            Saving will split this text into chunks and generate fresh embeddings with your configured
            embedding model.
          </p>

          <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
            <button
              onClick={() => setEditor(null)}
              className="rounded-lg border border-line px-3 py-1.5 text-[11.5px] font-medium text-muted transition hover:bg-surface2 hover:text-ink"
            >
              Cancel
            </button>
            <button
              onClick={() => void saveEditor()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-accent-hover disabled:opacity-60"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {editor.id ? "Save changes" : "Add to knowledge base"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${inputClass} pl-8`}
              placeholder="Search your knowledge base…"
            />
          </div>

          <p className="text-[11px] leading-relaxed text-muted">
            Supported uploads: PDF, TXT, DOCX, Markdown. Your documents and embeddings stay in your
            local SQLite database.
          </p>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-[12px] text-muted">
              <Loader2 size={16} className="animate-spin" /> Loading knowledge base…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-12 text-center">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-surface2 text-muted">
                <StickyNote size={20} />
              </div>
              <h3 className="mt-3 text-[13px] font-semibold">
                {items.length === 0 ? "Your knowledge base is empty" : "No matching items"}
              </h3>
              <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted">
                {items.length === 0
                  ? "Add a note about yourself or upload a document. Personal questions will use this information automatically."
                  : "Try a different search term."}
              </p>
              {items.length === 0 && (
                <button
                  onClick={startNew}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-accent-hover"
                >
                  <Plus size={13} /> Add your first note
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="group rounded-xl border border-line bg-surface2/40 p-3 transition hover:border-accent/30 hover:bg-surface2/70"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface text-muted">
                      {item.type === "document" ? <FileText size={15} /> : <StickyNote size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[12.5px] font-semibold" title={item.title}>
                            {item.title}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted">
                            <span className="uppercase tracking-wide">{item.type}</span>
                            <span>·</span>
                            <span>{item._count?.chunks ?? 0} chunks</span>
                            <span>·</span>
                            <span>{formatDate(item.updatedAt)}</span>
                            {item.source && (
                              <>
                                <span>·</span>
                                <span className="max-w-[200px] truncate">{item.source}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            onClick={() => startEdit(item)}
                            className="rounded-md p-1.5 text-muted transition hover:bg-surface3 hover:text-ink"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => void removeItem(item)}
                            className="rounded-md p-1.5 text-muted transition hover:bg-surface3 hover:text-danger"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                        {item.content}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
