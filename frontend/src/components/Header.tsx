import { BookOpen, Menu, Settings } from "lucide-react";

type Props = {
  title: string;
  onOpenSidebar: () => void;
  onOpenKnowledge: () => void;
  onOpenSettings: () => void;
};

export function Header({ title, onOpenSidebar, onOpenKnowledge, onOpenSettings }: Props) {
  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-app/85 px-3 backdrop-blur md:px-5">
      <button
        onClick={onOpenSidebar}
        className="rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink md:hidden"
        aria-label="Open sidebar"
      >
        <Menu size={19} />
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[13.5px] font-semibold">{title}</h1>
        <p className="hidden text-[11px] text-muted sm:block">Private, local-first AI assistant</p>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={onOpenKnowledge}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-muted transition hover:bg-surface2 hover:text-ink"
          title="Personal knowledge base"
        >
          <BookOpen size={16} />
          <span className="hidden sm:inline">Knowledge</span>
        </button>
        <button
          onClick={onOpenSettings}
          className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-ink"
          aria-label="Settings"
        >
          <Settings size={17} />
        </button>
      </div>
    </header>
  );
}
