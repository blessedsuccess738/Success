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
  MoreHorizontal,
  Lightbulb,
  Code2,
  FileText,
  Sparkles,
  Shield,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Message = {
  id: string | number;
  role: string;
  content: string;
  createdAt: string;
};

export default function ChatPage() {
  const [activeConvId, setActiveConvId] = useState<number | undefined>();
  const [selectedModel, setSelectedModel] = useState("gpt-5.4");
  const [inputValue, setInputValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: conversations, isLoading: convsLoading } = useListConversations();
  const { data: models } = useListModels();
  const { data: activeConversation } = useGetConversation(
    activeConvId!,
    { query: { enabled: !!activeConvId, queryKey: getGetConversationQueryKey(activeConvId!) } }
  );
  const createConversation = useCreateConversation();
  const deleteConversation = useDeleteConversation();
  const { messages, setMessages, sendMessage, isStreaming, stopStreaming } = useChatStream(activeConvId);

  useEffect(() => {
    if (activeConversation?.messages) {
      setMessages(
        activeConversation.messages.map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant" | "system",
          content: m.content,
          createdAt: m.createdAt,
        }))
      );
    }
  }, [activeConversation?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleNewConversation = useCallback(() => {
    setActiveConvId(undefined);
    setMessages([]);
    setInputValue("");
  }, [setMessages]);

  const handleSelectConversation = useCallback((id: number) => {
    setActiveConvId(id);
    setMessages([]);
  }, [setMessages]);

  const handleDeleteConversation = useCallback(
    (id: number, e: React.MouseEvent) => {
      e.stopPropagation();
      deleteConversation.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          if (activeConvId === id) {
            setActiveConvId(undefined);
            setMessages([]);
          }
        },
      });
    },
    [deleteConversation, queryClient, activeConvId, setMessages]
  );

  const doSend = useCallback(async (content: string) => {
    if (!content.trim() || isStreaming) return;
    setInputValue("");

    let convId = activeConvId;
    if (!convId) {
      const title = content.slice(0, 60) + (content.length > 60 ? "…" : "");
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
            onError: () => {
              toast({ variant: "destructive", title: "Failed to create conversation" });
              resolve();
            },
          }
        );
      });
    }

    if (convId) await sendMessage(content, selectedModel);
  }, [inputValue, isStreaming, activeConvId, selectedModel, createConversation, queryClient, sendMessage, toast]);

  const handleSend = useCallback(() => doSend(inputValue), [doSend, inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const autoResize = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  };

  const currentModelName = models?.find((m) => m.id === selectedModel)?.name ?? "SUCCESS DEV Ultra";

  const grouped = groupConversationsByDate(conversations ?? []);
  const hasChat = messages.length > 0;

  return (
    <div className="flex h-screen w-full overflow-hidden" style={{ background: "#212121", color: "#ececec" }}>
      {/* Sidebar */}
      <aside
        className="flex-shrink-0 flex flex-col transition-all duration-200 overflow-hidden"
        style={{
          width: sidebarOpen ? 260 : 0,
          background: "#171717",
          borderRight: sidebarOpen ? "1px solid #2f2f2f" : "none",
        }}
      >
        <div className="flex flex-col h-full" style={{ width: 260, minWidth: 260 }}>
          {/* Sidebar Top */}
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-[#8e8ea0]"
              title="Close sidebar"
            >
              <PanelLeftClose size={18} />
            </button>
            <button
              onClick={handleNewConversation}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-[#8e8ea0]"
              title="New chat"
            >
              <Pencil size={18} />
            </button>
          </div>

          {/* Nav */}
          <div className="px-3 py-1">
            <button
              onClick={handleNewConversation}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm hover:bg-white/10 transition-colors text-[#ececec]"
            >
              <Plus size={16} />
              New chat
            </button>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
            {convsLoading ? (
              <div className="space-y-1">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-9 rounded-xl animate-pulse" style={{ background: "#2a2a2a" }} />
                ))}
              </div>
            ) : (
              Object.entries(grouped).map(([label, convs]) =>
                convs.length > 0 ? (
                  <div key={label}>
                    <p className="text-xs px-3 mb-1 font-medium" style={{ color: "#8e8ea0" }}>{label}</p>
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
              <p className="text-xs text-center py-6" style={{ color: "#8e8ea0" }}>No conversations yet</p>
            )}
          </div>

          {/* Sidebar Footer */}
          <div className="px-3 py-3 border-t" style={{ borderColor: "#2f2f2f" }}>
            <button
              onClick={() => setLocation("/admin")}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm hover:bg-white/10 transition-colors"
              style={{ color: "#8e8ea0" }}
            >
              <Shield size={16} />
              Admin Panel
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Top Bar */}
        <div className="flex items-center px-4 pt-3 pb-1 gap-3 flex-shrink-0">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors"
              style={{ color: "#8e8ea0" }}
            >
              <PanelLeftOpen size={18} />
            </button>
          )}

          {/* Model Selector */}
          <div className="relative">
            <button
              onClick={() => setModelMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-base hover:bg-white/10 transition-colors"
              style={{ color: "#ececec" }}
            >
              {currentModelName}
              <ChevronDown size={16} style={{ color: "#8e8ea0" }} />
            </button>
            {modelMenuOpen && (
              <div
                className="absolute top-full left-0 mt-1 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[280px]"
                style={{ background: "#2f2f2f", border: "1px solid #3f3f3f" }}
              >
                {(models ?? []).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => { setSelectedModel(m.id); setModelMenuOpen(false); }}
                    className="flex flex-col items-start gap-0.5 w-full px-4 py-3 text-left hover:bg-white/10 transition-colors"
                    style={{ color: m.id === selectedModel ? "#10a37f" : "#ececec" }}
                  >
                    <span className="font-medium text-sm">{m.name}</span>
                    <span className="text-xs" style={{ color: "#8e8ea0" }}>{m.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Click-away for model menu */}
        {modelMenuOpen && (
          <div className="fixed inset-0 z-40" onClick={() => setModelMenuOpen(false)} />
        )}

        {/* Messages or Welcome */}
        <div className="flex-1 overflow-y-auto" ref={undefined}>
          {!hasChat ? (
            <WelcomeScreen
              onPrompt={(p) => doSend(p)}
              modelName={currentModelName}
              inputValue={inputValue}
              onInputChange={autoResize}
              onSend={handleSend}
              onKeyDown={handleKeyDown}
              textareaRef={textareaRef}
              isStreaming={isStreaming}
            />
          ) : (
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
              {messages.map((msg, idx) => (
                <MessageRow key={String(msg.id) + idx} message={msg} />
              ))}
              {isStreaming && messages[messages.length - 1]?.role === "assistant" && messages[messages.length - 1]?.content === "" && (
                <ThinkingIndicator />
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Input (only when chat is active) */}
        {hasChat && (
          <div className="flex-shrink-0 px-4 pb-4 pt-2">
            <div className="max-w-3xl mx-auto">
              <ChatInput
                inputValue={inputValue}
                onInputChange={autoResize}
                onSend={handleSend}
                onStop={stopStreaming}
                onKeyDown={handleKeyDown}
                textareaRef={textareaRef}
                isStreaming={isStreaming}
              />
              <p className="text-center text-xs mt-2" style={{ color: "#6e6e80" }}>
                SUCCESS DEV can make mistakes. Consider checking important information.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function ConvItem({
  conv,
  isActive,
  onSelect,
  onDelete,
}: {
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
      style={{
        background: isActive ? "#2a2a2a" : hovered ? "rgba(255,255,255,0.06)" : "transparent",
        color: "#ececec",
      }}
    >
      <span className="flex-1 truncate text-sm">{conv.title}</span>
      {(hovered || isActive) && (
        <button
          onClick={onDelete}
          className="p-1 rounded-md hover:bg-white/10 transition-colors flex-shrink-0"
          style={{ color: "#8e8ea0" }}
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}

function WelcomeScreen({
  onPrompt,
  modelName,
  inputValue,
  onInputChange,
  onSend,
  onKeyDown,
  textareaRef,
  isStreaming,
}: {
  onPrompt: (p: string) => void;
  modelName: string;
  inputValue: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  isStreaming: boolean;
}) {
  const suggestions = [
    { icon: <Lightbulb size={16} />, text: "Explain quantum computing", sub: "in simple terms" },
    { icon: <Code2 size={16} />, text: "Write a Python script", sub: "to sort a list of dictionaries" },
    { icon: <FileText size={16} />, text: "Summarize a long article", sub: "and extract key points" },
    { icon: <Sparkles size={16} />, text: "Brainstorm ideas", sub: "for a mobile app startup" },
  ];

  return (
    <div className="flex flex-col items-center justify-center h-full px-4 pb-4" style={{ minHeight: "calc(100vh - 60px)" }}>
      <div className="w-full max-w-2xl flex flex-col items-center">
        <h1 className="text-4xl font-semibold mb-8 text-center" style={{ color: "#ececec" }}>
          What's on your mind?
        </h1>

        <ChatInput
          inputValue={inputValue}
          onInputChange={onInputChange}
          onSend={onSend}
          onStop={() => {}}
          onKeyDown={onKeyDown}
          textareaRef={textareaRef}
          isStreaming={isStreaming}
          placeholder="Ask anything"
        />

        <div className="grid grid-cols-2 gap-2 mt-4 w-full">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => onPrompt(s.text + " " + s.sub)}
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl text-left transition-colors hover:opacity-90"
              style={{ background: "#2f2f2f", color: "#ececec", border: "1px solid #3f3f3f" }}
            >
              <span style={{ color: "#8e8ea0", flexShrink: 0, marginTop: 2 }}>{s.icon}</span>
              <div>
                <p className="text-sm font-medium leading-snug">{s.text}</p>
                <p className="text-xs mt-0.5" style={{ color: "#8e8ea0" }}>{s.sub}</p>
              </div>
            </button>
          ))}
        </div>

        <p className="mt-4 text-xs" style={{ color: "#6e6e80" }}>
          SUCCESS DEV can make mistakes. Consider checking important information.
        </p>
      </div>
    </div>
  );
}

function ChatInput({
  inputValue,
  onInputChange,
  onSend,
  onStop,
  onKeyDown,
  textareaRef,
  isStreaming,
  placeholder = "Message SUCCESS DEV...",
}: {
  inputValue: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onStop: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  isStreaming: boolean;
  placeholder?: string;
}) {
  return (
    <div
      className="w-full rounded-3xl px-4 py-3 flex items-end gap-3"
      style={{ background: "#2f2f2f", border: "1px solid #3f3f3f" }}
    >
      <textarea
        ref={textareaRef}
        value={inputValue}
        onChange={onInputChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={1}
        className="flex-1 bg-transparent outline-none resize-none text-sm leading-6 py-1"
        style={{
          color: "#ececec",
          caretColor: "#10a37f",
          maxHeight: 200,
          overflowY: "auto",
          fontFamily: "inherit",
        }}
      />
      <button
        onClick={isStreaming ? onStop : onSend}
        disabled={!isStreaming && !inputValue.trim()}
        className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all"
        style={{
          background: isStreaming
            ? "#ececec"
            : inputValue.trim()
            ? "#ececec"
            : "#3f3f3f",
          color: "#212121",
          cursor: !isStreaming && !inputValue.trim() ? "not-allowed" : "pointer",
        }}
      >
        {isStreaming ? <Square size={14} fill="currentColor" /> : <Send size={14} />}
      </button>
    </div>
  );
}

function MessageRow({ message }: { message: Message }) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          className="max-w-[80%] px-5 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap"
          style={{ background: "#2f2f2f", color: "#ececec" }}
        >
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-4 group">
      {/* Logo */}
      <div
        className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold mt-1"
        style={{ background: "#10a37f", color: "#fff" }}
      >
        S
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm leading-relaxed" style={{ color: "#ececec" }}>
          {message.content ? (
            <AssistantContent content={message.content} />
          ) : (
            <ThinkingIndicator />
          )}
        </div>
        <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg hover:bg-white/10 transition-colors"
            style={{ color: "#8e8ea0" }}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}

function AssistantContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.split("\n");
          const lang = lines[0].slice(3).trim() || "text";
          const code = lines.slice(1, lines[lines.length - 1] === "```" ? -1 : undefined).join("\n");
          return <InlineCodeBlock key={i} code={code} lang={lang} />;
        }
        if (!part) return null;
        return (
          <p key={i} className="whitespace-pre-wrap mb-3 last:mb-0">
            {part}
          </p>
        );
      })}
    </>
  );
}

function InlineCodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="rounded-2xl overflow-hidden my-3" style={{ background: "#171717", border: "1px solid #3f3f3f" }}>
      <div className="flex items-center justify-between px-4 py-2.5" style={{ background: "#1e1e1e", borderBottom: "1px solid #3f3f3f" }}>
        <span className="text-xs font-mono" style={{ color: "#8e8ea0" }}>{lang}</span>
        <button onClick={handleCopy} className="flex items-center gap-1.5 text-xs" style={{ color: "#8e8ea0" }}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm font-mono" style={{ color: "#ececec" }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-2 h-2 rounded-full animate-bounce"
          style={{ background: "#8e8ea0", animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}

function groupConversationsByDate(convs: { id: number; title: string; createdAt: string; updatedAt: string }[]) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const week = new Date(today.getTime() - 6 * 86400000);
  const month = new Date(today.getTime() - 29 * 86400000);

  const groups: Record<string, typeof convs> = {
    Today: [],
    Yesterday: [],
    "Previous 7 days": [],
    "Previous 30 days": [],
    Older: [],
  };

  for (const conv of [...convs].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())) {
    const d = new Date(conv.updatedAt);
    if (d >= today) groups["Today"].push(conv);
    else if (d >= yesterday) groups["Yesterday"].push(conv);
    else if (d >= week) groups["Previous 7 days"].push(conv);
    else if (d >= month) groups["Previous 30 days"].push(conv);
    else groups["Older"].push(conv);
  }

  return groups;
}
