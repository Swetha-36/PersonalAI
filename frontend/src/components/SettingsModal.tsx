import { useEffect, useState, type ReactNode } from "react";
import {
  BookOpen,
  Check,
  Database,
  Loader2,
  Moon,
  PlugZap,
  Save,
  Sun,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { api } from "../api";
import type { SettingsData } from "../types";
import type { Theme } from "../hooks/useTheme";
import { Modal } from "./Modal";

type Props = {
  open: boolean;
  onClose: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  onOpenKnowledge: () => void;
  onChatsCleared: () => void;
};

const MODEL_OPTIONS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-pro-latest",
  "gemini-3-flash-preview",
];
const DEFAULT_SETTINGS: SettingsData = {
  qwenModel: "gemini-3.5-flash",
  qwenEmbeddingModel: "gemini-embedding-001",
  qwenBaseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
  personalInstructions: "",
  hasApiKey: false,
};

const inputClass =
  "w-full rounded-lg border border-line bg-surface2 px-3 py-2 text-[13px] outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/10";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-[13px] font-semibold">{title}</h3>
      {description && <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{description}</p>}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

export function SettingsModal({
  open,
  onClose,
  theme,
  setTheme,
  onOpenKnowledge,
  onChatsCleared,
}: Props) {
  const [form, setForm] = useState<SettingsData>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setSaved(false);
    setCleared(false);
    setStatus(null);

    api
      .getSettings()
      .then((data) => {
        if (!alive) return;
        setForm(data);
      })
      .catch((err: any) => {
        if (alive) setError(err?.message || "Could not load settings.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    setTesting(true);
    api
      .getApiStatus()
      .then((data) => {
        if (alive) setStatus(data);
      })
      .catch((err: any) => {
        if (alive) setStatus({ ok: false, message: err?.message || "Connection check failed." });
      })
      .finally(() => {
        if (alive) setTesting(false);
      });

    return () => {
      alive = false;
    };
  }, [open]);

  const update = (patch: Partial<SettingsData>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setSaved(false);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const data = await api.saveSettings(form);
      setForm(data);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch (err: any) {
      setError(err?.message || "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      setStatus(await api.getApiStatus());
    } catch (err: any) {
      setStatus({ ok: false, message: err?.message || "Connection check failed." });
    } finally {
      setTesting(false);
    }
  };

  const clearHistory = async () => {
    if (!window.confirm("Delete all conversations? This cannot be undone.")) return;
    setClearing(true);
    setError(null);
    try {
      await api.clearAllConversations();
      onChatsCleared();
      setCleared(true);
    } catch (err: any) {
      setError(err?.message || "Could not clear chat history.");
    } finally {
      setClearing(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      subtitle="Configure your local AI assistant"
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-[12px] text-muted">
          <Loader2 size={16} className="animate-spin" /> Loading settings…
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          <Section
            title="Google Gemini model"
            description="PersonalAI uses Google's Gemini OpenAI-compatible endpoint. Changes apply to new responses."
          >
            <div className="space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-muted">Chat model</span>
                  <input
                    list="gemini-model-options"
                    value={form.qwenModel}
                    onChange={(e) => update({ qwenModel: e.target.value })}
                    className={inputClass}
                    placeholder="gemini-3.5-flash"
                  />
                  <datalist id="gemini-model-options">
                    {MODEL_OPTIONS.map((model) => (
                      <option key={model} value={model} />
                    ))}
                  </datalist>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-muted">Embedding model</span>
                  <input
                    value={form.qwenEmbeddingModel}
                    onChange={(e) => update({ qwenEmbeddingModel: e.target.value })}
                    className={inputClass}
                    placeholder="gemini-embedding-001"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-muted">API base URL</span>
                <input
                  value={form.qwenBaseUrl}
                  onChange={(e) => update({ qwenBaseUrl: e.target.value })}
                  className={inputClass}
                  placeholder="https://generativelanguage.googleapis.com/v1beta/openai/"
                />
              </label>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2/60 px-3 py-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      testing
                        ? "animate-pulse bg-amber-500"
                        : status?.ok
                          ? "bg-emerald-500"
                          : status
                            ? "bg-red-500"
                            : "bg-muted/40"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium">
                      {testing
                        ? "Checking connection…"
                        : status
                          ? status.ok
                            ? "API connected"
                            : "API not connected"
                          : "Connection not tested"}
                    </div>
                    <div className="truncate text-[10.5px] text-muted" title={status?.message}>
                      {status?.message ||
                        (form.hasApiKey
                          ? "Test the connection to Google Gemini."
                          : "Add GOOGLE_API_KEY to your .env file.")}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => void testConnection()}
                  disabled={testing}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium transition hover:bg-surface2 disabled:opacity-50"
                >
                  <PlugZap size={12.5} />
                  Test
                </button>
              </div>
            </div>
          </Section>

          <Section title="Appearance" description="Choose how PersonalAI looks on this device.">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTheme("light")}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-[12px] font-medium transition ${
                  theme === "light"
                    ? "border-accent/60 bg-accent-soft text-accent"
                    : "border-line bg-surface2 text-muted hover:text-ink"
                }`}
              >
                <Sun size={15} /> Light
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-[12px] font-medium transition ${
                  theme === "dark"
                    ? "border-accent/60 bg-accent-soft text-accent"
                    : "border-line bg-surface2 text-muted hover:text-ink"
                }`}
              >
                <Moon size={15} /> Dark
              </button>
            </div>
          </Section>

          <Section
            title="Personal AI instructions"
            description="Optional custom behavior. Example: “Be concise and use a friendly tone.”"
          >
            <textarea
              value={form.personalInstructions}
              onChange={(e) => update({ personalInstructions: e.target.value })}
              rows={4}
              className={`${inputClass} resize-y leading-relaxed`}
              placeholder="Tell PersonalAI how you want it to behave…"
            />
          </Section>

          <Section
            title="Personal knowledge base"
            description="Add notes and documents about yourself. Personal questions retrieve the most relevant chunks automatically."
          >
            <button
              onClick={onOpenKnowledge}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface2 px-3 py-2 text-[12px] font-medium transition hover:bg-surface3"
            >
              <BookOpen size={15} />
              Manage knowledge base
              <Database size={13} className="text-muted" />
            </button>
          </Section>

          <Section
            title="Chat history"
            description="All conversations are stored in your local SQLite database."
          >
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => void clearHistory()}
                disabled={clearing}
                className="inline-flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] font-medium text-danger transition hover:bg-danger/15 disabled:opacity-50"
              >
                {clearing ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Clear all chat history
              </button>
              {cleared && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                  <Check size={12.5} /> Chat history cleared
                </span>
              )}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-muted">
              <TriangleAlert size={11.5} /> This does not delete your knowledge base.
            </p>
          </Section>

          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            {saved && (
              <span className="mr-auto inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                <Check size={12.5} /> Saved
              </span>
            )}
            <button
              onClick={onClose}
              className="rounded-lg border border-line px-3 py-2 text-[12px] font-medium text-muted transition hover:bg-surface2 hover:text-ink"
            >
              Close
            </button>
            <button
              onClick={() => void save()}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-accent-hover disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save changes
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
