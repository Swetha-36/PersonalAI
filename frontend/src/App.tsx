import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { api, regenerateChat, streamChat } from "./api";
import type { Attachment, Conversation, Message } from "./types";
import { useTheme } from "./hooks/useTheme";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { ChatView } from "./components/ChatView";
import { Composer } from "./components/Composer";
import { SettingsModal } from "./components/SettingsModal";
import { KnowledgeModal } from "./components/KnowledgeModal";

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [composer, setComposer] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const streamingRef = useRef(false);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const refreshConversations = useCallback(async () => {
    try {
      setConversations(await api.listConversations());
    } catch (err: any) {
      setBanner(err?.message || "Could not load conversations.");
    }
  }, []);

  useEffect(() => {
    void refreshConversations();
  }, [refreshConversations]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const loadConversationById = useCallback(async (id: string) => {
    setLoadingConversation(true);
    try {
      const data = await api.getConversation(id);
      setActiveId(id);
      activeIdRef.current = id;
      setMessages(data.messages || []);
    } catch (err: any) {
      setBanner(err?.message || "Could not load conversation.");
    } finally {
      setLoadingConversation(false);
    }
  }, []);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    streamingRef.current = false;
    setActiveId(null);
    activeIdRef.current = null;
    setMessages([]);
    setComposer("");
    setBanner(null);
    setSidebarOpen(false);
  }, []);

  const selectConversation = useCallback(
    (id: string) => {
      if (id === activeIdRef.current && !streaming) return;
      if (streamingRef.current) {
        activeIdRef.current = id;
        abortRef.current?.abort();
        abortRef.current = null;
        setStreaming(false);
        streamingRef.current = false;
      }
      setSidebarOpen(false);
      void loadConversationById(id);
    },
    [loadConversationById, streaming]
  );

  const renameConversation = useCallback(async (id: string, title: string) => {
    try {
      const updated = await api.renameConversation(id, title);
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title: updated.title } : c)));
    } catch (err: any) {
      setBanner(err?.message || "Could not rename conversation.");
    }
  }, []);

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        if (activeIdRef.current === id) {
          abortRef.current?.abort();
          abortRef.current = null;
          setStreaming(false);
          streamingRef.current = false;
          setActiveId(null);
          activeIdRef.current = null;
          setMessages([]);
        }
        await api.deleteConversation(id);
        setConversations((prev) => prev.filter((c) => c.id !== id));
      } catch (err: any) {
        setBanner(err?.message || "Could not delete conversation.");
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (text: string, attachments: Attachment[]): Promise<boolean> => {
      if (streamingRef.current) return false;
      const clean = text.trim();
      if (!clean && attachments.length === 0) return false;

      setBanner(null);
      setComposer("");
      setStreaming(true);
      streamingRef.current = true;

      let conversationId = activeId;
      if (!conversationId) {
        try {
          const conversation = await api.createConversation(clean || undefined);
          conversationId = conversation.id;
          setActiveId(conversation.id);
          activeIdRef.current = conversation.id;
          setConversations((prev) => [conversation, ...prev]);
        } catch (err: any) {
          setStreaming(false);
          streamingRef.current = false;
          setBanner(err?.message || "Could not create a conversation.");
          setComposer(clean);
          return false;
        }
      }

      const assistantId = `temp-assistant-${Date.now()}`;
      const userMessage: Message = {
        id: `temp-user-${Date.now()}`,
        role: "user",
        content: clean || `Attached file(s): ${attachments.map((a) => a.name).join(", ")}`,
        attachments: attachments.map((a) => ({ id: a.id, name: a.name, text: "" })),
        createdAt: new Date().toISOString(),
      };
      const assistantMessage: Message = {
        id: assistantId,
        role: "assistant",
        content: "",
        pending: true,
      };

      setMessages((prev) => [...prev, userMessage, assistantMessage]);

      const controller = new AbortController();
      abortRef.current = controller;
      let accumulated = "";

      const updateAssistant = (patch: Partial<Message>) => {
        setMessages((prev) =>
          prev.map((message) => (message.id === assistantId ? { ...message, ...patch } : message))
        );
      };

      const finish = () => {
        setStreaming(false);
        streamingRef.current = false;
        abortRef.current = null;
      };

      void streamChat(
        { conversationId, message: clean, attachments },
        controller.signal,
        {
          onMeta: (meta) => updateAssistant({ sources: meta.sources }),
          onDelta: (delta) => {
            accumulated += delta;
            updateAssistant({ content: accumulated });
          },
          onDone: (data) => {
            updateAssistant({
              content: accumulated || "_No response was generated._",
              pending: false,
              sources: data.sources || [],
            });
            finish();
            void refreshConversations();
          },
          onError: (message) => {
            updateAssistant({
              content: accumulated ? `${accumulated}\n\n> **Error:** ${message}` : `**Error:** ${message}`,
              pending: false,
              error: true,
            });
            finish();
            void refreshConversations();
          },
        }
      ).catch((err: any) => {
        if (err?.name === "AbortError") {
          if (!accumulated) {
            setMessages((prev) => prev.filter((message) => message.id !== assistantId));
          } else {
            updateAssistant({ pending: false, content: accumulated });
          }
          finish();
          window.setTimeout(() => {
            if (activeIdRef.current === conversationId) {
              void loadConversationById(conversationId!);
            }
            void refreshConversations();
          }, 700);
        } else {
          updateAssistant({
            content: accumulated
              ? `${accumulated}\n\n> **Error:** ${err?.message || "Generation failed."}`
              : `**Error:** ${err?.message || "Generation failed."}`,
            pending: false,
            error: true,
          });
          finish();
        }
      });

      return true;
    },
    [activeId, loadConversationById, refreshConversations]
  );

  const regenerate = useCallback(() => {
    if (!activeId || streamingRef.current) return;
    const assistantIndex = messages.map((message) => message.role).lastIndexOf("assistant");
    if (assistantIndex < 0) return;
    if (!messages.slice(0, assistantIndex).some((message) => message.role === "user")) return;

    const conversationId = activeId;
    const base = messages.slice(0, assistantIndex);
    const assistantId = `temp-assistant-${Date.now()}`;
    const assistantMessage: Message = { id: assistantId, role: "assistant", content: "", pending: true };
    setMessages([...base, assistantMessage]);
    setBanner(null);
    setStreaming(true);
    streamingRef.current = true;

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = "";

    const updateAssistant = (patch: Partial<Message>) => {
      setMessages((prev) =>
        prev.map((message) => (message.id === assistantId ? { ...message, ...patch } : message))
      );
    };

    const finish = () => {
      setStreaming(false);
      streamingRef.current = false;
      abortRef.current = null;
    };

    void regenerateChat({ conversationId }, controller.signal, {
      onMeta: (meta) => updateAssistant({ sources: meta.sources }),
      onDelta: (delta) => {
        accumulated += delta;
        updateAssistant({ content: accumulated });
      },
      onDone: (data) => {
        updateAssistant({
          content: accumulated || "_No response was generated._",
          pending: false,
          sources: data.sources || [],
        });
        finish();
        void refreshConversations();
      },
      onError: (message) => {
        updateAssistant({
          content: accumulated ? `${accumulated}\n\n> **Error:** ${message}` : `**Error:** ${message}`,
          pending: false,
          error: true,
        });
        finish();
      },
    }).catch((err: any) => {
      if (err?.name === "AbortError") {
        if (!accumulated) {
          setMessages((prev) => prev.filter((message) => message.id !== assistantId));
        } else {
          updateAssistant({ pending: false, content: accumulated });
        }
        finish();
        window.setTimeout(() => {
          if (activeIdRef.current === conversationId) {
            void loadConversationById(conversationId);
          }
          void refreshConversations();
        }, 700);
      } else {
        updateAssistant({
          content: accumulated
            ? `${accumulated}\n\n> **Error:** ${err?.message || "Generation failed."}`
            : `**Error:** ${err?.message || "Generation failed."}`,
          pending: false,
          error: true,
        });
        finish();
      }
    });
  }, [activeId, loadConversationById, messages, refreshConversations]);

  const handleSuggestion = useCallback(
    (prompt: string) => {
      void sendMessage(prompt, []);
    },
    [sendMessage]
  );

  const handleChatsCleared = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    streamingRef.current = false;
    setConversations([]);
    setActiveId(null);
    activeIdRef.current = null;
    setMessages([]);
  }, []);

  const openSettings = useCallback(() => {
    setSidebarOpen(false);
    setKnowledgeOpen(false);
    setSettingsOpen(true);
  }, []);

  const openKnowledge = useCallback(() => {
    setSidebarOpen(false);
    setSettingsOpen(false);
    setKnowledgeOpen(true);
  }, []);

  const title = conversations.find((conversation) => conversation.id === activeId)?.title || "New chat";

  return (
    <div className="flex h-dvh overflow-hidden bg-app text-ink">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        open={sidebarOpen}
        theme={theme}
        onClose={() => setSidebarOpen(false)}
        onNewChat={newChat}
        onSelect={selectConversation}
        onRename={renameConversation}
        onDelete={deleteConversation}
        onOpenSettings={openSettings}
        onOpenKnowledge={openKnowledge}
        onToggleTheme={toggleTheme}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={title}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenKnowledge={openKnowledge}
          onOpenSettings={openSettings}
        />

        {banner && (
          <div className="flex items-start justify-between gap-3 border-b border-danger/20 bg-danger/10 px-3 py-2 text-[11.5px] text-danger sm:px-5">
            <span>{banner}</span>
            <button
              onClick={() => setBanner(null)}
              className="rounded p-0.5 hover:bg-danger/10"
              aria-label="Dismiss error"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <ChatView
          messages={messages}
          loading={loadingConversation}
          streaming={streaming}
          onSuggestion={handleSuggestion}
          onRegenerate={regenerate}
        />

        <Composer
          value={composer}
          onChange={setComposer}
          onSend={sendMessage}
          onStop={stopGeneration}
          streaming={streaming}
        />
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        setTheme={setTheme}
        onOpenKnowledge={openKnowledge}
        onChatsCleared={handleChatsCleared}
      />
      <KnowledgeModal open={knowledgeOpen} onClose={() => setKnowledgeOpen(false)} />
    </div>
  );
}
