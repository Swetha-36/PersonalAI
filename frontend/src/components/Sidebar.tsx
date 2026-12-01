import { useState } from "react";
import {
  Check,
  BookOpen,
  MessageSquare,
  Moon,
  Pencil,
  Settings,
  Sparkles,
  SquarePen,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { Conversation } from "../types";
import type { Theme } from "../hooks/useTheme";

type Props = {
  conversations: Conversation[];
  activeId: string | null;
  open: boolean;
  theme: Theme;
  onClose: () => void;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onOpenSettings: () => void;
  onOpenKnowledge: () => void;
  onToggleTheme: () => void;
};

function NavButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-muted transition hover:bg-surface2 hover:text-ink"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function Sidebar({
  conversations,
  activeId,
  open,
  theme,
  onClose,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onOpenSettings,
  onOpenKnowledge,
  onToggleTheme,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const startEditing = (conversation: Conversation) => {
    setEditingId(conversation.id);
    setDraft(conversation.title);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const title = draft.trim();
    if (title) onRename(editingId, title);
    setEditingId(null);
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/40 backdrop-blur-sm transition-opacity md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[276px] flex-col border-r border-line bg-surface transition-transform duration-200 md:static md:z-auto md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-3 pb-1 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#14b88b] to-[#0a7a5d] text-white shadow-sm shadow-emerald-900/20">
              <Sparkles size={17} strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[15px] font-semibold leading-tight">PersonalAI</div>
              <div className="text-[11px] text-muted">Private. Local. Yours.</div>
            </div>
          </div>
          <button
            className="rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink md:hidden"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-3 pt-3">
          <button
            onClick={onNewChat}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-hover active:scale-[0.99]"
          >
            <SquarePen size={16} />
            New chat
          </button>
        </div>

        <div className="flex items-center justify-between px-4 pb-1.5 pt-5">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Chats</span>
          <span className="text-[10.5px] text-muted">{conversations.length}</span>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {conversations.length === 0 && (
            <div className="px-2 pt-2 text-[12px] leading-relaxed text-muted">
              No chats yet. Start a conversation and it will appear here.
            </div>
          )}
          {conversations.map((conversation) => {
            const active = conversation.id === activeId;
            if (editingId === conversation.id) {
              return (
                <div key={conversation.id} className="px-1 py-0.5">
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitEdit();
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onBlur={commitEdit}
                    className="w-full rounded-lg border border-accent/60 bg-surface2 px-2 py-1.5 text-[13px] outline-none ring-2 ring-accent/15"
                  />
                </div>
              );
            }
            return (
              <div
                key={conversation.id}
                className={`group flex items-center gap-1 rounded-lg pr-1 transition ${
                  active ? "bg-surface2" : "hover:bg-surface2/70"
                }`}
              >
                <button
                  onClick={() => {
                    onSelect(conversation.id);
                    onClose();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left"
                  title={conversation.title}
                >
                  <MessageSquare
                    size={14.5}
                    className={active ? "shrink-0 text-accent" : "shrink-0 text-muted"}
                  />
                  <span className="truncate text-[13px]">{conversation.title}</span>
                </button>
                <div className="flex shrink-0 items-center opacity-0 transition group-hover:opacity-100">
                  <button
                    onClick={() => startEditing(conversation)}
                    className="rounded-md p-1.5 text-muted hover:bg-surface3 hover:text-ink"
                    aria-label="Rename chat"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${conversation.title}"?`)) onDelete(conversation.id);
                    }}
                    className="rounded-md p-1.5 text-muted hover:bg-surface3 hover:text-danger"
                    aria-label="Delete chat"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="space-y-0.5 border-t border-line p-2">
          <NavButton
            icon={<BookOpen size={16} />}
            label="Knowledge base"
            onClick={onOpenKnowledge}
          />
          <NavButton icon={<Settings size={16} />} label="Settings" onClick={onOpenSettings} />
          <button
            onClick={onToggleTheme}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-muted transition hover:bg-surface2 hover:text-ink"
          >
            <span className="flex items-center gap-2.5">
              {theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
              <span>{theme === "dark" ? "Dark mode" : "Light mode"}</span>
            </span>
            <span
              className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                theme === "dark" ? "bg-accent" : "bg-surface3"
              }`}
            >
              <span
                className={`grid h-3.5 w-3.5 place-items-center rounded-full bg-white shadow transition ${
                  theme === "dark" ? "translate-x-4" : "translate-x-0"
                }`}
              >
                {theme === "dark" ? <Check size={9} className="text-accent" /> : null}
              </span>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
