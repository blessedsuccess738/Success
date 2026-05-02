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
  Video,
  Paperclip,
  X,
  Download,
  FolderOpen,
  LogOut,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Message = {
  id: string | number;
  role: string;
  content: string;
  createdAt: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
};

export default function ChatPage() {
  const [activeConvId, setActiveConvId] = useState<number | undefined>();
  const [selectedModel, setSelectedModel] = useState("gpt-5.4");
  const [inputValue, setInputValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [attachedFile, setAttachedFile] = useState<{ url: string; type: string; name: string } | null>(null);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
          attachmentUrl: m.attachmentUrl,
          attachmentType: m.attachmentType,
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
    setAttachedFile(null);
  }, [setMessages]);

  const handleSelectConversation = useCallback((id: number) => {
    setActiveConvId(id);
    setMessages([]);
    setAttachedFile(null);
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

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo && file.size > 10 * 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "Max 10MB for non-image files." });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      setAttachedFile({
        url: dataUrl,
        type: file.type,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }, [toast]);

  const doSend = useCallback(async (content: string) => {
    if (!content.trim() && !attachedFile) return;
    if (isStreaming) return;
    const finalContent = content.trim() || (attachedFile ? `[Attached: ${attachedFile.name}]` : "");
    setInputValue("");
    const fileToSend = attachedFile;
    setAttachedFile(null);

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
            onError: () => {
              toast({ variant: "destructive", title: "Failed to create conversation" });
              resolve();
            },
          }
        );
      });
    }

    if (convId) {
      await sendMessage(finalContent, selectedModel, fileToSend ?? undefined);
    }
  }, [inputValue, attachedFile, isStreaming, activeConvId, selectedModel, createConversation, queryClient, sendMessage, toast]);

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

  const currentModelName = models?.find((m) => m.id === selectedModel)?.name ?? "GHOST DEV Ultra";
  const grouped = groupConversationsByDate(conversations ?? []);
  const hasChat = messages.length > 0;

  return (
    <div className="flex h-screen w-full overflow-hidden" style={{ background: "#212121", color: "#ececec" }}>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/*,video/*,application/pdf,.txt,.md,.js,.ts,.py,.json,.csv,.zip"
        onChange={handleFileSelect}
      />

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
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <button onClick={() => setSidebarOpen(false)} className="p-2 rounded-lg hover:bg-white/10 transition-colors" style={{ color: "#8e8ea0" }}>
              <PanelLeftClose size={18} />
            </button>
            <button onClick={handleNewConversation} className="p-2 rounded-lg hover:bg-white/10 transition-colors" style={{ color: "#8e8ea0" }}>
              <Pencil size={18} />
            </button>
          </div>

          <div className="px-3 py-1">
            <button
              onClick={handleNewConversation}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm hover:bg-white/10 transition-colors"
              style={{ color: "#ececec" }}
            >
              <Plus size={16} />
              New chat
            </button>
          </div>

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

          <div className="px-3 py-3 border-t space-y-1" style={{ borderColor: "#2f2f2f" }}>
            {user && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl" style={{ color: "#8e8ea0" }}>
                {user.profileImageUrl ? (
                  <img src={user.profileImageUrl} alt="avatar" className="w-6 h-6 rounded-full flex-shrink-0" />
                ) : (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0" style={{ background: "#10a37f", color: "#fff" }}>
                    {(user.firstName?.[0] ?? user.email?.[0] ?? "U").toUpperCase()}
                  </div>
                )}
                <span className="text-xs truncate flex-1">{user.firstName ?? user.email ?? "User"}</span>
              </div>
            )}
            <button
              onClick={() => setLocation("/admin")}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm hover:bg-white/10 transition-colors"
              style={{ color: "#8e8ea0" }}
            >
              <Shield size={15} />
              Admin Panel
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm hover:bg-white/10 transition-colors"
              style={{ color: "#8e8ea0" }}
            >
              <LogOut size={15} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Top Bar */}
        <div className="flex items-center px-4 pt-3 pb-1 gap-3 flex-shrink-0">
          {!sidebarOpen && (
            <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg hover:bg-white/10 transition-colors" style={{ color: "#8e8ea0" }}>
              <PanelLeftOpen size={18} />
            </button>
          )}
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
              <div className="absolute top-full left-0 mt-1 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[280px]" style={{ background: "#2f2f2f", border: "1px solid #3f3f3f" }}>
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

        {modelMenuOpen && <div className="fixed inset-0 z-40" onClick={() => setModelMenuOpen(false)} />}

        {/* Messages or Welcome */}
        <div className="flex-1 overflow-y-auto">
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
              attachedFile={attachedFile}
              onAttach={() => fileInputRef.current?.click()}
              onRemoveAttach={() => setAttachedFile(null)}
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

        {/* Bottom Input (active chat) */}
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
                attachedFile={attachedFile}
                onAttach={() => fileInputRef.current?.click()}
                onRemoveAttach={() => setAttachedFile(null)}
              />
              <p className="text-center text-xs mt-2" style={{ color: "#6e6e80" }}>
                GHOST DEV 😈 by GHOST PROTOCOL — use responsibly
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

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
      style={{ background: isActive ? "#2a2a2a" : hovered ? "rgba(255,255,255,0.06)" : "transparent", color: "#ececec" }}
    >
      <span className="flex-1 truncate text-sm">{conv.title}</span>
      {(hovered || isActive) && (
        <button onClick={onDelete} className="p-1 rounded-md hover:bg-white/10 transition-colors flex-shrink-0" style={{ color: "#8e8ea0" }}>
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}

function AttachButton({ onAttach }: { onAttach: () => void }) {
  const [open, setOpen] = useState(false);

  const options = [
    { icon: <Camera size={15} />, label: "Camera", accept: "image/*", capture: "environment" },
    { icon: <Image size={15} />, label: "Image / Video", accept: "image/*,video/*" },
    { icon: <Paperclip size={15} />, label: "File (PDF, code, etc)", accept: ".pdf,.txt,.md,.js,.ts,.py,.json,.csv" },
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all hover:bg-white/10"
        style={{ color: "#8e8ea0" }}
        title="Attach file"
      >
        <Plus size={16} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 mb-2 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[200px]" style={{ background: "#2f2f2f", border: "1px solid #3f3f3f" }}>
            {options.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = opt.accept;
                  if ("capture" in opt) input.setAttribute("capture", opt.capture as string);
                  input.onchange = (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const dataUrl = reader.result as string;
                      onAttach();
                      window.dispatchEvent(new CustomEvent("attach-file", { detail: { url: dataUrl, type: file.type, name: file.name } }));
                    };
                    reader.readAsDataURL(file);
                  };
                  input.click();
                  setOpen(false);
                }}
                className="flex items-center gap-3 w-full px-4 py-3 text-left text-sm hover:bg-white/10 transition-colors"
                style={{ color: "#ececec" }}
              >
                <span style={{ color: "#8e8ea0" }}>{opt.icon}</span>
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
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
  attachedFile,
  onAttach,
  onRemoveAttach,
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
  onAttach: () => void;
  onRemoveAttach: () => void;
  placeholder?: string;
}) {
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);

  const handleFileFromOption = useCallback((type: string, accept: string, capture?: string) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    if (capture) input.setAttribute("capture", capture);
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        const event = new CustomEvent("attach-file-direct", {
          detail: { url: dataUrl, type: file.type, name: file.name }
        });
        window.dispatchEvent(event);
      };
      reader.readAsDataURL(file);
    };
    input.click();
    setAttachMenuOpen(false);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const { url, type, name } = (e as CustomEvent).detail;
      const syntheticEvent = { target: { value: "" } } as any;
      window.dispatchEvent(new CustomEvent("set-attached-file", { detail: { url, type, name } }));
    };
    window.addEventListener("attach-file-direct", handler);
    return () => window.removeEventListener("attach-file-direct", handler);
  }, []);

  return (
    <div className="w-full rounded-3xl px-3 py-3" style={{ background: "#2f2f2f", border: "1px solid #3f3f3f" }}>
      {/* Attachment preview */}
      {attachedFile && (
        <div className="flex items-center gap-2 mb-2 px-1">
          {attachedFile.type.startsWith("image/") ? (
            <img src={attachedFile.url} alt="attachment" className="h-16 rounded-lg object-cover" />
          ) : attachedFile.type.startsWith("video/") ? (
            <video src={attachedFile.url} className="h-16 rounded-lg" />
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs" style={{ background: "#3a3a3a", color: "#ececec" }}>
              <Paperclip size={13} />
              {attachedFile.name}
            </div>
          )}
          <button onClick={onRemoveAttach} className="p-1 rounded-full hover:bg-white/10" style={{ color: "#8e8ea0" }}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* Attach button with menu */}
        <div className="relative flex-shrink-0">
          <button
            type="button"
            onClick={() => setAttachMenuOpen((v) => !v)}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:bg-white/10 mb-1"
            style={{ color: "#8e8ea0" }}
            title="Attach"
          >
            <Plus size={16} />
          </button>
          {attachMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setAttachMenuOpen(false)} />
              <div className="absolute bottom-full left-0 mb-2 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[210px]" style={{ background: "#2a2a2a", border: "1px solid #3f3f3f" }}>
                <button type="button" onClick={() => handleFileFromOption("camera", "image/*", "environment")} className="flex items-center gap-3 w-full px-4 py-3 text-sm hover:bg-white/10 transition-colors text-left" style={{ color: "#ececec" }}>
                  <Camera size={15} style={{ color: "#8e8ea0" }} /> Camera
                </button>
                <button type="button" onClick={() => handleFileFromOption("image", "image/*,video/*")} className="flex items-center gap-3 w-full px-4 py-3 text-sm hover:bg-white/10 transition-colors text-left" style={{ color: "#ececec" }}>
                  <Image size={15} style={{ color: "#8e8ea0" }} /> Photo & Video
                </button>
                <button type="button" onClick={() => handleFileFromOption("file", ".pdf,.txt,.md,.js,.ts,.py,.json,.csv,.zip")} className="flex items-center gap-3 w-full px-4 py-3 text-sm hover:bg-white/10 transition-colors text-left" style={{ color: "#ececec" }}>
                  <Paperclip size={15} style={{ color: "#8e8ea0" }} /> File
                </button>
              </div>
            </>
          )}
        </div>

        <textarea
          ref={textareaRef}
          value={inputValue}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          rows={1}
          className="flex-1 bg-transparent outline-none resize-none text-sm leading-6 py-1"
          style={{ color: "#ececec", caretColor: "#10a37f", maxHeight: 200, overflowY: "auto", fontFamily: "inherit" }}
        />

        <button
          onClick={isStreaming ? onStop : onSend}
          disabled={!isStreaming && !inputValue.trim() && !attachedFile}
          className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all mb-1"
          style={{
            background: isStreaming ? "#ececec" : (inputValue.trim() || attachedFile) ? "#ececec" : "#3f3f3f",
            color: "#212121",
            cursor: (!isStreaming && !inputValue.trim() && !attachedFile) ? "not-allowed" : "pointer",
          }}
        >
          {isStreaming ? <Square size={14} fill="currentColor" /> : <Send size={14} />}
        </button>
      </div>
    </div>
  );
}

function WelcomeScreen({ onPrompt, modelName, inputValue, onInputChange, onSend, onKeyDown, textareaRef, isStreaming, attachedFile, onAttach, onRemoveAttach }: {
  onPrompt: (p: string) => void;
  modelName: string;
  inputValue: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  isStreaming: boolean;
  attachedFile: { url: string; type: string; name: string } | null;
  onAttach: () => void;
  onRemoveAttach: () => void;
}) {
  const suggestions = [
    { icon: <Code2 size={16} />, text: "Build a full-stack app", sub: "React + Express + PostgreSQL with auth" },
    { icon: <Sparkles size={16} />, text: "Clone a website exactly", sub: "Pixel-perfect HTML/CSS/JS replica" },
    { icon: <Lightbulb size={16} />, text: "Research any topic", sub: "Deep analysis with web sources" },
    { icon: <FileText size={16} />, text: "Generate & download code", sub: "Full project as a ZIP file" },
  ];

  return (
    <div className="flex flex-col items-center justify-center h-full px-4 pb-4" style={{ minHeight: "calc(100vh - 60px)" }}>
      <div className="w-full max-w-2xl flex flex-col items-center">
        <div className="text-5xl mb-4">😈</div>
        <h1 className="text-4xl font-semibold mb-2 text-center" style={{ color: "#ececec" }}>
          What's on your mind?
        </h1>
        <p className="text-sm mb-8" style={{ color: "#8e8ea0" }}>GHOST DEV — no limits</p>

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
          placeholder="Ask anything..."
        />

        <div className="grid grid-cols-2 gap-2 mt-4 w-full">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => onPrompt(s.text + ": " + s.sub)}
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
          GHOST DEV 😈 by GHOST PROTOCOL — use responsibly
        </p>
      </div>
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
        <div className="max-w-[80%]">
          {message.attachmentUrl && message.attachmentType?.startsWith("image") && (
            <div className="mb-2 flex justify-end">
              <img src={message.attachmentUrl} alt="attachment" className="max-h-48 rounded-2xl object-cover" />
            </div>
          )}
          {message.attachmentUrl && message.attachmentType?.startsWith("video") && (
            <div className="mb-2 flex justify-end">
              <video src={message.attachmentUrl} controls className="max-h-48 rounded-2xl" />
            </div>
          )}
          {message.content && (
            <div className="px-5 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap" style={{ background: "#2f2f2f", color: "#ececec" }}>
              {message.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-4 group">
      <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-sm mt-1" style={{ background: "#1a1a2e", color: "#10a37f", border: "1px solid #10a37f33", fontSize: 16 }}>
        😈
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm leading-relaxed" style={{ color: "#ececec" }}>
          {message.content ? <AssistantContent content={message.content} /> : <ThinkingIndicator />}
        </div>
        <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={handleCopy} className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg hover:bg-white/10 transition-colors" style={{ color: "#8e8ea0" }}>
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
  const hasFolderStructure = content.includes("📁") || content.includes("├──") || content.includes("└──");

  return (
    <div>
      {hasFolderStructure && hasMultipleCodeBlocks(content) && (
        <ZipDownloadButton content={content} />
      )}
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const firstLine = part.split("\n")[0];
          const lang = firstLine.slice(3).trim() || "text";
          const lines = part.split("\n");
          const code = lines.slice(1, lines[lines.length - 1] === "```" ? -1 : undefined).join("\n");
          return <InlineCodeBlock key={i} code={code} lang={lang} />;
        }
        if (!part) return null;
        return (
          <p key={i} className="whitespace-pre-wrap mb-3 last:mb-0" style={{ lineHeight: 1.7 }}>
            {part}
          </p>
        );
      })}
    </div>
  );
}

function hasMultipleCodeBlocks(content: string) {
  const matches = content.match(/```[\s\S]*?```/g);
  return (matches?.length ?? 0) >= 2;
}

function ZipDownloadButton({ content }: { content: string }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      const codeBlocks = [...content.matchAll(/```(\w*)\n([\s\S]*?)```/g)];
      const fileNameMatches = [...content.matchAll(/[├└─\s]+(?:📄\s+)?([^\n]+\.\w+)/g)];

      codeBlocks.forEach((block, idx) => {
        const lang = block[1] || "txt";
        const code = block[2];
        let filename = fileNameMatches[idx]?.[1]?.trim() ?? `file-${idx + 1}.${lang || "txt"}`;
        filename = filename.replace(/[^\w./\-]/g, "").trim() || `file-${idx + 1}.txt`;
        zip.file(filename, code);
      });

      if (zip.files && Object.keys(zip.files).length > 0) {
        const blob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ghost-dev-project.zip";
        a.click();
        URL.revokeObjectURL(url);
      }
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
      className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl mb-3 transition-all hover:opacity-90"
      style={{ background: "#10a37f22", color: "#10a37f", border: "1px solid #10a37f44" }}
    >
      <Download size={13} />
      {downloading ? "Packing ZIP…" : "Download project as ZIP"}
    </button>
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
        <span key={i} className="w-2 h-2 rounded-full animate-bounce" style={{ background: "#8e8ea0", animationDelay: `${i * 150}ms` }} />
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
  const groups: Record<string, typeof convs> = { Today: [], Yesterday: [], "Previous 7 days": [], "Previous 30 days": [], Older: [] };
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
