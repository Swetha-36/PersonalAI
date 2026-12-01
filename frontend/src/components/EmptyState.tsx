import { Code2, GraduationCap, Lightbulb, Sparkles, UserRound } from "lucide-react";

const SUGGESTIONS = [
  {
    icon: UserRound,
    title: "Tell me about myself",
    description: "Use my personal knowledge base",
    prompt: "Tell me about myself using what you know about me.",
  },
  {
    icon: Code2,
    title: "Write some code",
    description: "Generate or debug code",
    prompt: "Help me write clean, modern JavaScript code.",
  },
  {
    icon: GraduationCap,
    title: "Explain a concept",
    description: "Learn something new",
    prompt: "Explain how React hooks work with a simple example.",
  },
  {
    icon: Lightbulb,
    title: "Plan a project",
    description: "Think through an idea",
    prompt: "Help me plan a personal project from idea to launch.",
  },
];

export function EmptyState({ onSuggestion }: { onSuggestion: (prompt: string) => void }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#14b88b] to-[#0a7a5d] text-white shadow-lg shadow-emerald-900/15">
        <Sparkles size={26} strokeWidth={2} />
      </div>
      <h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">What can I help with?</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        Ask anything, write code, or explore your personal knowledge base. Personal questions use
        your local notes and documents.
      </p>

      <div className="mt-8 grid w-full gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS.map((suggestion) => {
          const Icon = suggestion.icon;
          return (
            <button
              key={suggestion.title}
              onClick={() => onSuggestion(suggestion.prompt)}
              className="group flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-left transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
            >
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface2 text-muted transition group-hover:bg-accent-soft group-hover:text-accent">
                <Icon size={16} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold">{suggestion.title}</span>
                <span className="block text-[11.5px] text-muted">{suggestion.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-8 text-[11px] text-muted">
        Tip: add your background, skills, projects, and goals in the knowledge base for accurate
        personal answers.
      </p>
    </div>
  );
}
