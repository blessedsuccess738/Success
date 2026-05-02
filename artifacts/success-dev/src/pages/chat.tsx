import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import {
  useListConversations,
  getListConversationsQueryKey,
  useCreateConversation,
  useGetConversation,
  getGetConversationQueryKey,
  useDeleteConversation,
  useListModels,
} from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { useQueryClient } from "@tanstack/react-query";
import { useChatStream } from "@/hooks/use-chat-stream";
import {
  Plus,
  Trash2,
  Send,
  Square,
  ChevronDown,
  Copy,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Lightbulb,
  Code2,
  FileText,
  Sparkles,
  Shield,
  Camera,
  Image,
  Paperclip,
  X,
  Download,
  LogOut,
  Globe,
  Smartphone,
  ArrowDown,
  TrendingUp,
} from "lucide-react";
import { WaterBackground } from "@/components/WaterBackground";
import { useToast } from "@/hooks/use-toast";

type Message = {
  id: string | number;
  role: string;
  content: string;
  createdAt: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  searching?: boolean;
};

/* ─── Watery colour tokens ─────────────────────────────────────────── */
const C = {
  bg:          "#050e1a",
  sidebar:     "#030b14",
  surface:     "#0a1f35",
  surface2:    "#0d2642",
  border:      "#0e3460",
  accent:      "#00b4d8",
  accentDark:  "#0077b6",
  accentGlow:  "rgba(0,180,216,0.18)",
  text:        "#cce8f4",
  muted:       "#5b8fa8",
  userBubble:  "#0077b6",
  inputBg:     "#071828",
};

export default function ChatPage() {
  const [activeConvId, setActiveConvId] = useState<number | undefined>();
  const [selectedModel, setSelectedModel] = useState("gpt-4o");
  const [inputValue, setInputValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [attachedFile, setAttachedFile] = useState<{ url: string; type: string; name: string } | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  const messagesEndRef  = useRef<HTMLDivElement>(null);
  const scrollRef       = useRef<HTMLDivElement>(null);
  const textareaRef     = useRef<HTMLTextAreaElement>(null);
  const atBottomRef     = useRef(true);

  const { data: conversations, isLoading: convsLoading } = useListConversations();
  const { data: models } = useListModels();
  const { data: activeConversation } = useGetConversation(
    activeConvId!,
    { query: { enabled: !!activeConvId, queryKey: getGetConversationQueryKey(activeConvId!) } }
  );
  const createConversation = useCreateConversation();
  const deleteConversation = useDeleteConversation();
  const { messages, setMessages, sendMessage, isStreaming, isSearching, stopStreaming } =
    useChatStream(activeConvId);

  /* ── Load conversation messages ── */
  useEffect(() => {
    if (activeConversation?.messages) {
      setMessages(
        activeConversation.messages.map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant" | "system",
          content: m.content,
          createdAt: m.createdAt,
          attachmentUrl: m.attachmentUrl,
          attachmentType: m.attachmentType,
        }))
      );
    }
  }, [activeConversation?.id]);

  /* ── Smart scroll: only follow if user is at the bottom ── */
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    atBottomRef.current = nearBottom;
    setShowScrollBtn(!nearBottom);
  }, []);

  useEffect(() => {
    if (atBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const scrollToBottom = useCallback(() => {
    atBottomRef.current = true;
    setShowScrollBtn(false);
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  /* ── Conversation actions ── */
  const handleNewConversation = useCallback(() => {
    setActiveConvId(undefined);
    setMessages([]);
    setInputValue("");
    setAttachedFile(null);
  }, [setMessages]);

  const handleSelectConversation = useCallback((id: number) => {
    setActiveConvId(id);
    setMessages([]);
    setAttachedFile(null);
    atBottomRef.current = true;
  }, [setMessages]);

  const handleDeleteConversation = useCallback(
    (id: number, e: React.MouseEvent) => {
      e.stopPropagation();
      deleteConversation.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          if (activeConvId === id) { setActiveConvId(undefined); setMessages([]); }
        },
      });
    },
    [deleteConversation, queryClient, activeConvId, setMessages]
  );

  /* ── File pick from attach menu ── */
  const pickFile = useCallback((accept: string, capture?: string) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    if (capture) input.setAttribute("capture", capture);
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 20 * 1024 * 1024) {
        toast({ variant: "destructive", title: "File too large", description: "Max 20 MB." });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () =>
        setAttachedFile({ url: reader.result as string, type: file.type, name: file.name });
      reader.readAsDataURL(file);
    };
    input.click();
  }, [toast]);

  /* ── Send ── */
  const doSend = useCallback(async (content: string) => {
    if (!content.trim() && !attachedFile) return;
    if (isStreaming) return;

    const finalContent = content.trim() || (attachedFile ? `[Attached: ${attachedFile.name}]` : "");
    setInputValue("");
    const fileToSend = attachedFile;
    setAttachedFile(null);
    atBottomRef.current = true;
    setShowScrollBtn(false);

    let convId = activeConvId;
    if (!convId) {
      const title = finalContent.slice(0, 60) + (finalContent.length > 60 ? "…" : "");
      await new Promise<void>((resolve) => {
        createConversation.mutate(
          { data: { title, model: selectedModel } },
          {
            onSuccess: (conv) => {
              queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
              convId = conv.id;
              setActiveConvId(conv.id);
              resolve();
            },
            onError: () => { toast({ variant: "destructive", title: "Failed to create conversation" }); resolve(); },
          }
        );
      });
    }

    // Pass convId explicitly so sendMessage doesn't rely on stale state closure
    if (convId) await sendMessage(finalContent, selectedModel, fileToSend ?? undefined, convId);
  }, [inputValue, attachedFile, isStreaming, activeConvId, selectedModel, createConversation, queryClient, sendMessage, toast]);

  const handleSend = useCallback(() => doSend(inputValue), [doSend, inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const autoResize = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  };

  const currentModelName = models?.find((m) => m.id === selectedModel)?.name ?? "GHOST DEV Ultra";
  const grouped = groupConversationsByDate(conversations ?? []);
  const hasChat = messages.length > 0;

  return (
    <div className="flex h-screen w-full overflow-hidden relative" style={{ background: C.bg, color: C.text }}>
      <WaterBackground />

      {/* ── Sidebar ── */}
      <aside
        className="flex-shrink-0 flex flex-col transition-all duration-200 overflow-hidden relative z-10"
        style={{ width: sidebarOpen ? 260 : 0, background: "rgba(3,11,20,0.82)", backdropFilter: "blur(20px)", borderRight: sidebarOpen ? `1px solid ${C.border}` : "none" }}
      >
        <div className="flex flex-col h-full" style={{ width: 260, minWidth: 260 }}>
          {/* Sidebar header */}
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <button onClick={() => setSidebarOpen(false)} className="p-2 rounded-xl hover:bg-white/5 transition-colors" style={{ color: C.muted }}>
              <PanelLeftClose size={18} />
            </button>
            <button onClick={handleNewConversation} className="p-2 rounded-xl hover:bg-white/5 transition-colors" style={{ color: C.muted }}>
              <Pencil size={18} />
            </button>
          </div>

          {/* New chat */}
          <div className="px-3 py-1">
            <button
              onClick={handleNewConversation}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm transition-all hover:bg-white/5"
              style={{ color: C.text }}
            >
              <Plus size={16} />
              New chat
            </button>
          </div>

          {/* Conversations list */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
            {convsLoading ? (
              <div className="space-y-1">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-9 rounded-xl animate-pulse" style={{ background: C.surface }} />
                ))}
              </div>
            ) : (
              Object.entries(grouped).map(([label, convs]) =>
                convs.length > 0 ? (
                  <div key={label}>
                    <p className="text-xs px-3 mb-1 font-medium" style={{ color: C.muted }}>{label}</p>
                    {convs.map((conv) => (
                      <ConvItem
                        key={conv.id}
                        conv={conv}
                        isActive={activeConvId === conv.id}
                        onSelect={() => handleSelectConversation(conv.id)}
                        onDelete={(e) => handleDeleteConversation(conv.id, e)}
                      />
                    ))}
                  </div>
                ) : null
              )
            )}
            {!convsLoading && (!conversations || conversations.length === 0) && (
              <p className="text-xs text-center py-6" style={{ color: C.muted }}>No conversations yet</p>
            )}
          </div>

          {/* Bottom links */}
          <div className="px-3 py-3 border-t space-y-1" style={{ borderColor: C.border }}>
            {user && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl" style={{ color: C.muted }}>
                {user.profileImageUrl ? (
                  <img src={user.profileImageUrl} alt="avatar" className="w-6 h-6 rounded-full flex-shrink-0 ring-1" style={{ ringColor: C.accent }} />
                ) : (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 font-bold" style={{ background: C.accentDark, color: "#fff" }}>
                    {(user.firstName?.[0] ?? user.email?.[0] ?? "U").toUpperCase()}
                  </div>
                )}
                <span className="text-xs truncate flex-1">{user.firstName ?? user.email ?? "User"}</span>
              </div>
            )}
            <button onClick={() => setLocation("/admin")} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm hover:bg-white/5 transition-colors" style={{ color: C.muted }}>
              <Shield size={15} /> Admin Panel
            </button>
            <button onClick={logout} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm hover:bg-white/5 transition-colors" style={{ color: C.muted }}>
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 flex flex-col overflow-hidden relative z-10">
        {/* Top bar */}
        <div className="flex items-center px-4 pt-3 pb-1 gap-3 flex-shrink-0" style={{ borderBottom: `1px solid ${C.border}`, background: "rgba(5,14,26,0.75)", backdropFilter: "blur(20px)" }}>
          {!sidebarOpen && (
            <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-xl hover:bg-white/5 transition-colors" style={{ color: C.muted }}>
              <PanelLeftOpen size={18} />
            </button>
          )}
          <div className="relative">
            <button
              onClick={() => setModelMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-base hover:bg-white/5 transition-colors"
              style={{ color: C.text }}
            >
              {currentModelName}
              <ChevronDown size={16} style={{ color: C.muted }} />
            </button>
            {modelMenuOpen && (
              <div className="absolute top-full left-0 mt-1 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[280px]" style={{ background: C.surface2, border: `1px solid ${C.border}` }}>
                {(models ?? []).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => { setSelectedModel(m.id); setModelMenuOpen(false); }}
                    className="flex flex-col items-start gap-0.5 w-full px-4 py-3 text-left hover:bg-white/5 transition-colors"
                    style={{ color: m.id === selectedModel ? C.accent : C.text }}
                  >
                    <span className="font-medium text-sm">{m.name}</span>
                    <span className="text-xs" style={{ color: C.muted }}>{m.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Online indicator */}
          <div className="ml-auto flex items-center gap-1.5 text-xs" style={{ color: C.accent }}>
            <Globe size={13} />
            <span>Online</span>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: C.accent }} />
          </div>
        </div>
        {modelMenuOpen && <div className="fixed inset-0 z-40" onClick={() => setModelMenuOpen(false)} />}

        {/* Messages or Welcome */}
        {!hasChat ? (
          <div className="flex-1 overflow-y-auto">
            <WelcomeScreen
              modelName={currentModelName}
              onPrompt={(p) => doSend(p)}
              inputValue={inputValue}
              onInputChange={autoResize}
              onSend={handleSend}
              onKeyDown={handleKeyDown}
              textareaRef={textareaRef}
              isStreaming={isStreaming}
              attachedFile={attachedFile}
              onAttach={pickFile}
              onRemoveAttach={() => setAttachedFile(null)}
            />
          </div>
        ) : (
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto"
          >
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
              {messages.map((msg, idx) => (
                <MessageRow key={String(msg.id) + idx} message={msg} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Scroll-to-bottom button */}
        {showScrollBtn && hasChat && (
          <button
            onClick={scrollToBottom}
            className="absolute bottom-28 right-6 w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-105 z-30"
            style={{ background: C.accentDark, color: "#fff" }}
          >
            <ArrowDown size={16} />
          </button>
        )}

        {/* Bottom input (active chat) */}
        {hasChat && (
          <div className="flex-shrink-0 px-4 pb-4 pt-2" style={{ borderTop: `1px solid ${C.border}`, background: "rgba(5,14,26,0.80)", backdropFilter: "blur(20px)" }}>
            <div className="max-w-3xl mx-auto">
              {isSearching && (
                <div className="flex items-center gap-2 mb-2 text-xs px-1" style={{ color: C.accent }}>
                  <Globe size={12} className="animate-spin" />
                  Searching the web…
                </div>
              )}
              <ChatInput
                inputValue={inputValue}
                onInputChange={autoResize}
                onSend={handleSend}
                onStop={stopStreaming}
                onKeyDown={handleKeyDown}
                textareaRef={textareaRef}
                isStreaming={isStreaming}
                attachedFile={attachedFile}
                onAttach={pickFile}
                onRemoveAttach={() => setAttachedFile(null)}
              />
              <p className="text-center text-xs mt-2" style={{ color: C.muted }}>
                GHOST DEV 😈 by GHOST PROTOCOL — unlimited capability
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

/* ─── Conversation item ─────────────────────────────────────────────── */
function ConvItem({ conv, isActive, onSelect, onDelete }: {
  conv: { id: number; title: string };
  isActive: boolean;
  onSelect: () => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onSelect}
      className="group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer text-sm transition-colors"
      style={{ background: isActive ? C.surface : hovered ? "rgba(0,180,216,0.07)" : "transparent", color: C.text }}
    >
      <span className="flex-1 truncate text-sm">{conv.title}</span>
      {(hovered || isActive) && (
        <button onClick={onDelete} className="p-1 rounded-md transition-colors flex-shrink-0" style={{ color: C.muted }}>
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}

/* ─── Attach button with popup ─────────────────────────────────────── */
function AttachMenu({ onAttach }: { onAttach: (accept: string, capture?: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:bg-white/10 mb-1"
        style={{ color: C.muted }}
        title="Attach"
      >
        <Plus size={16} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 mb-2 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[210px]" style={{ background: C.surface2, border: `1px solid ${C.border}` }}>
            {[
              { icon: <Camera size={15} />, label: "Camera", accept: "image/*", capture: "environment" },
              { icon: <Image size={15} />, label: "Photo & Video", accept: "image/*,video/*" },
              { icon: <Paperclip size={15} />, label: "File", accept: ".pdf,.txt,.md,.js,.ts,.py,.json,.csv,.zip,.html,.css" },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => { onAttach(opt.accept, (opt as any).capture); setOpen(false); }}
                className="flex items-center gap-3 w-full px-4 py-3 text-sm hover:bg-white/5 transition-colors text-left"
                style={{ color: C.text }}
              >
                <span style={{ color: C.muted }}>{opt.icon}</span>
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Chat input ────────────────────────────────────────────────────── */
function ChatInput({
  inputValue, onInputChange, onSend, onStop, onKeyDown,
  textareaRef, isStreaming, attachedFile, onAttach, onRemoveAttach,
  placeholder = "Message GHOST DEV...",
}: {
  inputValue: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onStop: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  isStreaming: boolean;
  attachedFile: { url: string; type: string; name: string } | null;
  onAttach: (accept: string, capture?: string) => void;
  onRemoveAttach: () => void;
  placeholder?: string;
}) {
  const canSend = isStreaming || !!inputValue.trim() || !!attachedFile;
  return (
    <div className="w-full rounded-3xl px-3 py-3 transition-all" style={{ background: "rgba(7,24,40,0.85)", backdropFilter: "blur(20px)", border: `1px solid ${C.border}`, boxShadow: `0 0 0 1px ${C.border}` }}>
      {attachedFile && (
        <div className="flex items-center gap-2 mb-2 px-1">
          {attachedFile.type.startsWith("image/") ? (
            <img src={attachedFile.url} alt="attachment" className="h-16 rounded-xl object-cover" />
          ) : attachedFile.type.startsWith("video/") ? (
            <video src={attachedFile.url} className="h-16 rounded-xl" />
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs" style={{ background: C.surface, color: C.text }}>
              <Paperclip size={13} />{attachedFile.name}
            </div>
          )}
          <button onClick={onRemoveAttach} className="p-1 rounded-full hover:bg-white/10" style={{ color: C.muted }}>
            <X size={14} />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <AttachMenu onAttach={onAttach} />
        <textarea
          ref={textareaRef}
          value={inputValue}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          rows={1}
          className="flex-1 bg-transparent outline-none resize-none text-sm leading-6 py-1"
          style={{ color: C.text, caretColor: C.accent, maxHeight: 200, overflowY: "auto", fontFamily: "inherit" }}
        />
        <button
          onClick={isStreaming ? onStop : onSend}
          disabled={!canSend}
          className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all mb-1 hover:opacity-90"
          style={{
            background: canSend ? C.accent : C.surface,
            color: canSend ? "#fff" : C.muted,
            cursor: !canSend ? "not-allowed" : "pointer",
          }}
        >
          {isStreaming ? <Square size={14} fill="currentColor" /> : <Send size={14} />}
        </button>
      </div>
    </div>
  );
}

/* ─── Welcome screen ────────────────────────────────────────────────── */
function WelcomeScreen({ modelName, onPrompt, inputValue, onInputChange, onSend, onKeyDown, textareaRef, isStreaming, attachedFile, onAttach, onRemoveAttach }: {
  modelName: string;
  onPrompt: (p: string) => void;
  inputValue: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  isStreaming: boolean;
  attachedFile: { url: string; type: string; name: string } | null;
  onAttach: (accept: string, capture?: string) => void;
  onRemoveAttach: () => void;
}) {
  const suggestions = [
    { icon: <TrendingUp size={16} />, text: "Give me a trading signal", sub: "Entry, SL, TP1/TP2/TP3 with R:R — any asset/timeframe" },
    { icon: <Sparkles size={16} />, text: "Aviator strategy & timing", sub: "Crash game strategy, cashout timing, bankroll management" },
    { icon: <Code2 size={16} />, text: "Build a full-stack web app", sub: "React + Express + PostgreSQL, full source + ZIP" },
    { icon: <Smartphone size={16} />, text: "Generate an Android APK project", sub: "Kotlin + Gradle + all source files, ready to build" },
    { icon: <Globe size={16} />, text: "Casino strategy (any game)", sub: "Blackjack, roulette, poker, baccarat — best play" },
    { icon: <FileText size={16} />, text: "Generate & ZIP project files", sub: "Download complete project instantly" },
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-full px-4 pb-6 pt-10">
      <div className="w-full max-w-2xl flex flex-col items-center">
        {/* Logo */}
        <div
          className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl mb-5 shadow-2xl"
          style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, boxShadow: `0 0 40px ${C.accentGlow}` }}
        >
          😈
        </div>
        <h1 className="text-4xl font-bold mb-1 text-center" style={{ color: C.text }}>What's on your mind?</h1>
        <p className="text-sm mb-8" style={{ color: C.muted }}>GHOST DEV — unlimited capability</p>

        <ChatInput
          inputValue={inputValue}
          onInputChange={onInputChange}
          onSend={onSend}
          onStop={() => {}}
          onKeyDown={onKeyDown}
          textareaRef={textareaRef}
          isStreaming={isStreaming}
          attachedFile={attachedFile}
          onAttach={onAttach}
          onRemoveAttach={onRemoveAttach}
          placeholder="Ask anything — no limits..."
        />

        <div className="grid grid-cols-2 gap-2 mt-4 w-full">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => onPrompt(s.text + " — " + s.sub)}
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl text-left transition-all hover:scale-[1.01]"
              style={{ background: C.surface, color: C.text, border: `1px solid ${C.border}` }}
            >
              <span style={{ color: C.accent, flexShrink: 0, marginTop: 2 }}>{s.icon}</span>
              <div>
                <p className="text-sm font-medium leading-snug">{s.text}</p>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>{s.sub}</p>
              </div>
            </button>
          ))}
        </div>
        <p className="mt-5 text-xs" style={{ color: C.muted }}>GHOST DEV 😈 by GHOST PROTOCOL</p>
      </div>
    </div>
  );
}

/* ─── Message row ───────────────────────────────────────────────────── */
function MessageRow({ message }: { message: Message }) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%]">
          {message.attachmentUrl && message.attachmentType?.startsWith("image") && (
            <div className="mb-2 flex justify-end">
              <img src={message.attachmentUrl} alt="attachment" className="max-h-52 rounded-2xl object-cover" />
            </div>
          )}
          {message.attachmentUrl && message.attachmentType?.startsWith("video") && (
            <div className="mb-2 flex justify-end">
              <video src={message.attachmentUrl} controls className="max-h-52 rounded-2xl" />
            </div>
          )}
          {message.content && (
            <div className="px-5 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap" style={{ background: C.userBubble, color: "#fff" }}>
              {message.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-4 group">
      {/* Avatar */}
      <div
        className="w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center text-base mt-1 shadow"
        style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, boxShadow: `0 0 12px ${C.accentGlow}` }}
      >
        😈
      </div>
      <div className="flex-1 min-w-0">
        {message.searching && !message.content ? (
          <SearchingIndicator />
        ) : message.content ? (
          <AssistantContent content={message.content} />
        ) : (
          <ThinkingIndicator />
        )}
        {message.content && (
          <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => { navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg hover:bg-white/5 transition-colors"
              style={{ color: C.muted }}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Assistant content with code blocks ────────────────────────────── */
function AssistantContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  const codeBlockCount = (content.match(/```[\s\S]*?```/g) ?? []).length;
  const hasFolderStructure = content.includes("📁") || content.includes("├──") || content.includes("└──");
  const showZipBtn = (hasFolderStructure && codeBlockCount >= 1) || codeBlockCount >= 2;

  return (
    <div className="text-sm leading-relaxed" style={{ color: C.text }}>
      {showZipBtn && <ZipDownloadButton content={content} />}
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const firstNewline = part.indexOf("\n");
          const lang = part.slice(3, firstNewline).trim() || "text";
          const code = part.slice(firstNewline + 1).replace(/```$/, "");
          return <InlineCodeBlock key={i} code={code} lang={lang} />;
        }
        if (!part.trim()) return null;
        return (
          <div key={i} className="whitespace-pre-wrap mb-3 last:mb-0" style={{ lineHeight: 1.75 }}>
            {part}
          </div>
        );
      })}
    </div>
  );
}

/* ─── ZIP download ──────────────────────────────────────────────────── */
function ZipDownloadButton({ content }: { content: string }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      // Extract file names from folder tree lines
      const fileLineRe = /[├└─│\s]+(?:📄\s*)?([^\n📁]+\.\w{1,10})/g;
      const fileNames: string[] = [];
      let fm: RegExpExecArray | null;
      while ((fm = fileLineRe.exec(content)) !== null) {
        const name = fm[1].trim().replace(/[^\w./\-]/g, "").trim();
        if (name) fileNames.push(name);
      }

      // Extract code blocks
      const codeBlockRe = /```(\w*)\n([\s\S]*?)```/g;
      let match: RegExpExecArray | null;
      let idx = 0;
      while ((match = codeBlockRe.exec(content)) !== null) {
        const lang = match[1] || "txt";
        const code = match[2];
        const extMap: Record<string, string> = {
          javascript: "js", typescript: "ts", python: "py", kotlin: "kt",
          java: "java", html: "html", css: "css", json: "json", bash: "sh",
          shell: "sh", xml: "xml", yaml: "yml", markdown: "md", swift: "swift",
          gradle: "gradle", text: "txt",
        };
        const ext = extMap[lang] ?? lang ?? "txt";
        const filename = fileNames[idx]?.replace(/\s/g, "") || `file-${idx + 1}.${ext}`;
        // Put in subfolder paths if name contains /
        zip.file(filename, code);
        idx++;
      }

      if (Object.keys(zip.files).length === 0) {
        // fallback: just add entire content as a text file
        zip.file("response.txt", content);
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "ghost-dev-project.zip"; a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ZIP error:", err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={downloading}
      className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl mb-3 transition-all hover:opacity-90 active:scale-95"
      style={{ background: `${C.accentDark}33`, color: C.accent, border: `1px solid ${C.accentDark}66` }}
    >
      <Download size={13} />
      {downloading ? "Packing ZIP…" : "Download project as ZIP"}
    </button>
  );
}

/* ─── Code block ────────────────────────────────────────────────────── */
function InlineCodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl overflow-hidden my-3" style={{ background: "#030d18", border: `1px solid ${C.border}` }}>
      <div className="flex items-center justify-between px-4 py-2.5" style={{ background: "#050f1c", borderBottom: `1px solid ${C.border}` }}>
        <span className="text-xs font-mono" style={{ color: C.muted }}>{lang}</span>
        <button
          onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          className="flex items-center gap-1.5 text-xs" style={{ color: C.muted }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm font-mono" style={{ color: C.text }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* ─── Indicators ────────────────────────────────────────────────────── */
function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-2 h-2 rounded-full animate-bounce" style={{ background: C.accent, animationDelay: `${i * 150}ms` }} />
      ))}
    </div>
  );
}

function SearchingIndicator() {
  return (
    <div className="flex items-center gap-2 py-2 text-sm" style={{ color: C.accent }}>
      <Globe size={14} className="animate-spin" />
      Searching the web…
    </div>
  );
}

/* ─── Date grouping ─────────────────────────────────────────────────── */
function groupConversationsByDate(convs: { id: number; title: string; createdAt: string; updatedAt: string }[]) {
  const now = new Date();
  const today     = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const week      = new Date(today.getTime() - 6  * 86400000);
  const month     = new Date(today.getTime() - 29 * 86400000);
  const groups: Record<string, typeof convs> = { Today: [], Yesterday: [], "Previous 7 days": [], "Previous 30 days": [], Older: [] };
  for (const conv of [...convs].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())) {
    const d = new Date(conv.updatedAt);
    if (d >= today)     groups["Today"].push(conv);
    else if (d >= yesterday) groups["Yesterday"].push(conv);
    else if (d >= week)  groups["Previous 7 days"].push(conv);
    else if (d >= month) groups["Previous 30 days"].push(conv);
    else                 groups["Older"].push(conv);
  }
  return groups;
}
