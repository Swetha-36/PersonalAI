import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import type { Message } from "../types";
import { EmptyState } from "./EmptyState";
import { MessageBubble } from "./MessageBubble";

type Props = {
  messages: Message[];
  loading: boolean;
  streaming: boolean;
  onSuggestion: (prompt: string) => void;
  onRegenerate: () => void;
};

export function ChatView({ messages, loading, streaming, onSuggestion, onRegenerate }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth", block: "end" });
  }, [messages, streaming]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <Loader2 size={16} className="animate-spin" />
          Loading conversation…
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EmptyState onSuggestion={onSuggestion} />
      </div>
    );
  }

  const lastIndex = messages.length - 1;
  const last = messages[lastIndex];
  const canRegenerate = !streaming && last?.role === "assistant" && !last.pending;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {messages.map((message, index) => (
          <MessageBubble
            key={message.id}
            message={message}
            canRegenerate={canRegenerate && index === lastIndex}
            onRegenerate={onRegenerate}
          />
        ))}
        <div ref={bottomRef} className="h-1" />
      </div>
    </div>
  );
}
