import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import {
  useListConversations, getListConversationsQueryKey,
  useCreateConversation, useGetConversation, getGetConversationQueryKey,
  useDeleteConversation, useListModels,
} from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { useQueryClient } from "@tanstack/react-query";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useVoice } from "@/hooks/use-voice";
import { UserPanel, loadSettings, saveSettings } from "@/components/UserPanel";
import type { UserSettings } from "@/components/UserPanel";
import { WaterBackground } from "@/components/WaterBackground";
import {
  Plus, Trash2, Send, Square, ChevronDown, Copy, Check,
  PanelLeftClose, PanelLeftOpen, Pencil, Lightbulb, Code2, FileText,
  Sparkles, Shield, Camera, Image, Paperclip, X, Download,
  LogOut, Globe, Smartphone, ArrowDown, TrendingUp, Mic, MicOff,
  Volume2, VolumeX, ChevronRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Msg = {
  id: string | number; role: string; content: string; createdAt: string;
  attachmentUrl?: string | null; attachmentType?: string | null; searching?: boolean;
};

/* ── Colours ── */
const C = {
  bg: "#050e1a", sidebar: "#030b14", surface: "#0a1f35", surface2: "#0d2642",
  border: "#0e3460", accent: "#00b4d8", accentDark: "#0077b6",
  accentGlow: "rgba(0,180,216,0.18)", text: "#cce8f4", muted: "#5b8fa8",
  userBubble: "#0077b6", inputBg: "#071828",
};

export default function ChatPage() {
  const [activeConvId,  setActiveConvId]  = useState<number|undefined>();
  const [selectedModel, setSelectedModel] = useState("gpt-4o");
  const [inputValue,    setInputValue]    = useState("");
  const [sidebarOpen,   setSidebarOpen]   = useState(true);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [attachedFile,  setAttachedFile]  = useState<{url:string;type:string;name:string}|null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [showUserPanel, setShowUserPanel] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(loadSettings);

  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const qc = useQueryClient();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollRef      = useRef<HTMLDivElement>(null);
  const textareaRef    = useRef<HTMLTextAreaElement>(null);
  const atBottomRef    = useRef(true);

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
  const voice = useVoice();

  /* ── Auto-TTS last assistant message ── */
  useEffect(() => {
    if (!settings.ttsEnabled) return;
    const last = messages[messages.length - 1];
    if (last?.role === "assistant" && last.content && !isStreaming) {
      voice.speak(last.content, settings.voiceRate);
    }
  }, [isStreaming]);

  /* ── Keyboard shortcuts ── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); handleNewConversation(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "b") { e.preventDefault(); setSidebarOpen(v => !v); }
      if (e.key === "Escape" && isStreaming) stopStreaming();
      if ((e.altKey) && e.key === "v") { e.preventDefault(); handleVoiceToggle(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isStreaming]);

  /* ── Load conversation messages ── */
  useEffect(() => {
    if (activeConversation?.messages) {
      setMessages(activeConversation.messages.map(m => ({
        id: m.id, role: m.role as any, content: m.content,
        createdAt: m.createdAt, attachmentUrl: m.attachmentUrl, attachmentType: m.attachmentType,
      })));
    }
  }, [activeConversation?.id]);

  /* ── Smart scroll ── */
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    atBottomRef.current = nearBottom;
    setShowScrollBtn(!nearBottom);
  }, []);

  useEffect(() => {
    if (atBottomRef.current) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const scrollToBottom = useCallback(() => {
    atBottomRef.current = true; setShowScrollBtn(false);
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  /* ── Conversation actions ── */
  const handleNewConversation = useCallback(() => {
    setActiveConvId(undefined); setMessages([]); setInputValue(""); setAttachedFile(null);
    atBottomRef.current = true;
  }, [setMessages]);

  const handleSelectConversation = useCallback((id: number) => {
    setActiveConvId(id); setMessages([]); setAttachedFile(null); atBottomRef.current = true;
  }, [setMessages]);

  const handleDeleteConversation = useCallback((id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteConversation.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        if (activeConvId === id) { setActiveConvId(undefined); setMessages([]); }
      },
    });
  }, [deleteConversation, qc, activeConvId, setMessages]);

  /* ── File picker ── */
  const pickFile = useCallback((accept: string, capture?: string) => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = accept;
    if (capture) input.setAttribute("capture", capture);
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 20 * 1024 * 1024) { toast({ variant: "destructive", title: "File too large", description: "Max 20 MB." }); return; }
      const reader = new FileReader();
      reader.onloadend = () => setAttachedFile({ url: reader.result as string, type: file.type, name: file.name });
      reader.readAsDataURL(file);
    };
    input.click();
  }, [toast]);

  /* ── Voice toggle ── */
  const handleVoiceToggle = useCallback(() => {
    if (voice.isListening) { voice.stopListening(); return; }
    const ok = voice.startListening((text) => {
      setInputValue(text);
      textareaRef.current?.focus();
    }, settings.language);
    if (!ok) toast({ variant: "destructive", title: "Voice not supported", description: "Use Chrome or Edge for voice input." });
  }, [voice, settings.language, toast]);

  /* ── Send ── */
  const doSend = useCallback(async (content: string) => {
    if (!content.trim() && !attachedFile) return;
    if (isStreaming) return;
    const finalContent = content.trim() || (attachedFile ? `[Attached: ${attachedFile.name}]` : "");
    // prepend custom instructions to first message of new chat
    const contentToSend = (!activeConvId && settings.customInstructions)
      ? `[User context: ${settings.customInstructions}]\n\n${finalContent}`
      : finalContent;
    setInputValue(""); const fileToSend = attachedFile; setAttachedFile(null);
    atBottomRef.current = true; setShowScrollBtn(false);
    voice.stopSpeaking();

    let convId = activeConvId;
    if (!convId) {
      const title = finalContent.slice(0, 60) + (finalContent.length > 60 ? "…" : "");
      await new Promise<void>((resolve) => {
        createConversation.mutate({ data: { title, model: selectedModel } }, {
          onSuccess: (conv) => {
            qc.invalidateQueries({ queryKey: getListConversationsQueryKey() });
            convId = conv.id; setActiveConvId(conv.id); resolve();
          },
          onError: () => { toast({ variant: "destructive", title: "Failed to create conversation" }); resolve(); },
        });
      });
    }
    if (convId) await sendMessage(contentToSend, selectedModel, fileToSend ?? undefined, convId);
  }, [inputValue, attachedFile, isStreaming, activeConvId, selectedModel, settings, createConversation, qc, sendMessage, toast, voice]);

  const handleSend = useCallback(() => doSend(inputValue), [doSend, inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && settings.enterToSend) { e.preventDefault(); handleSend(); }
  };

  const autoResize = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    const el = e.target; el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  };

  const currentModelName = models?.find(m => m.id === selectedModel)?.name ?? "GHOST DEV Ultra";
  const grouped = groupConversationsByDate(conversations ?? []);
  const hasChat = messages.length > 0;
  const initials = ((user?.firstName?.[0] ?? "") + (user?.lastName?.[0] ?? "")) || user?.email?.[0]?.toUpperCase() || "G";

  return (
    <div className="flex h-screen w-full overflow-hidden relative" style={{ background: C.bg, color: C.text }}>
      <WaterBackground />

      {/* ═══ SIDEBAR ═══ */}
      <aside
        className="flex-shrink-0 flex flex-col transition-all duration-200 overflow-hidden relative z-10"
        style={{ width: sidebarOpen ? 260 : 0, background: "rgba(3,11,20,0.88)", backdropFilter: "blur(20px)", borderRight: sidebarOpen ? `1px solid ${C.border}` : "none" }}
      >
        <div className="flex flex-col h-full" style={{ width: 260, minWidth: 260 }}>
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <button onClick={() => setSidebarOpen(false)} className="p-2 rounded-xl hover:bg-white/5 transition-colors" style={{ color: C.muted }}><PanelLeftClose size={18} /></button>
            <button onClick={handleNewConversation} className="p-2 rounded-xl hover:bg-white/5 transition-colors" style={{ color: C.muted }}><Pencil size={18} /></button>
          </div>

          <div className="px-3 py-1">
            <button onClick={handleNewConversation} className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm transition-all hover:bg-white/5" style={{ color: C.text }}>
              <Plus size={16} /> New chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
            {convsLoading
              ? [1,2,3,4].map(i => <div key={i} className="h-9 rounded-xl animate-pulse" style={{ background: C.surface }} />)
              : Object.entries(grouped).map(([label, convs]) =>
                  convs.length > 0 ? (
                    <div key={label}>
                      <p className="text-xs px-3 mb-1 font-medium" style={{ color: C.muted }}>{label}</p>
                      {convs.map(conv => (
                        <ConvItem key={conv.id} conv={conv} isActive={activeConvId === conv.id}
                          onSelect={() => handleSelectConversation(conv.id)}
                          onDelete={e => handleDeleteConversation(conv.id, e)} />
                      ))}
                    </div>
                  ) : null
                )
            }
            {!convsLoading && !conversations?.length && (
              <p className="text-xs text-center py-6" style={{ color: C.muted }}>No conversations yet</p>
            )}
          </div>

          {/* ── User profile row → opens UserPanel ── */}
          <div className="px-3 py-3 border-t" style={{ borderColor: C.border }}>
            <button
              onClick={() => setShowUserPanel(true)}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl transition-all hover:bg-white/5 group"
              style={{ color: C.text }}
            >
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt="avatar" className="w-7 h-7 rounded-full flex-shrink-0 ring-1" style={{ outline: `1px solid ${C.border}` }} />
              ) : (
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, color: "#fff" }}>
                  {initials}
                </div>
              )}
              <span className="text-sm truncate flex-1 text-left">{user?.firstName ?? user?.email ?? "Ghost User"}</span>
              <ChevronRight size={13} className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" style={{ color: C.muted }} />
            </button>

            <button onClick={() => setLocation("/admin")} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-sm hover:bg-white/5 transition-colors mt-0.5" style={{ color: C.muted }}>
              <Shield size={15} /> Admin Panel
            </button>
          </div>
        </div>
      </aside>

      {/* ═══ MAIN ═══ */}
      <main className="flex-1 flex flex-col overflow-hidden relative z-10">
        {/* Top bar */}
        <div className="flex items-center px-4 pt-3 pb-1 gap-3 flex-shrink-0" style={{ borderBottom: `1px solid ${C.border}`, background: "rgba(5,14,26,0.75)", backdropFilter: "blur(20px)" }}>
          {!sidebarOpen && (
            <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-xl hover:bg-white/5 transition-colors" style={{ color: C.muted }}><PanelLeftOpen size={18} /></button>
          )}
          {/* Model selector */}
          <div className="relative">
            <button onClick={() => setModelMenuOpen(v => !v)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-base hover:bg-white/5 transition-colors" style={{ color: C.text }}>
              {currentModelName}
              <ChevronDown size={16} style={{ color: C.muted }} />
            </button>
            {modelMenuOpen && (
              <div className="absolute top-full left-0 mt-1 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[280px]" style={{ background: C.surface2, border: `1px solid ${C.border}` }}>
                {(models ?? []).map(m => (
                  <button key={m.id} onClick={() => { setSelectedModel(m.id); setModelMenuOpen(false); }}
                    className="flex flex-col items-start gap-0.5 w-full px-4 py-3 text-left hover:bg-white/5 transition-colors"
                    style={{ color: m.id === selectedModel ? C.accent : C.text }}>
                    <span className="font-medium text-sm">{m.name}</span>
                    <span className="text-xs" style={{ color: C.muted }}>{m.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {modelMenuOpen && <div className="fixed inset-0 z-40" onClick={() => setModelMenuOpen(false)} />}

          {/* TTS toggle */}
          <button
            onClick={() => { const next = { ...settings, ttsEnabled: !settings.ttsEnabled }; setSettings(next); saveSettings(next); if (settings.ttsEnabled) voice.stopSpeaking(); }}
            className="ml-auto p-2 rounded-xl hover:bg-white/5 transition-colors"
            style={{ color: settings.ttsEnabled ? C.accent : C.muted }}
            title={settings.ttsEnabled ? "Voice output ON — click to mute" : "Enable voice output"}
          >
            {settings.ttsEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          {/* Online indicator */}
          <div className="flex items-center gap-1.5 text-xs" style={{ color: C.accent }}>
            <Globe size={13} />
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: C.accent }} />
          </div>
        </div>

        {/* Messages / Welcome */}
        {!hasChat ? (
          <div className="flex-1 overflow-y-auto">
            <WelcomeScreen
              modelName={currentModelName}
              onPrompt={p => doSend(p)}
              inputValue={inputValue} onInputChange={autoResize}
              onSend={handleSend} onKeyDown={handleKeyDown}
              textareaRef={textareaRef} isStreaming={isStreaming}
              attachedFile={attachedFile} onAttach={pickFile}
              onRemoveAttach={() => setAttachedFile(null)}
              voice={voice} onVoiceToggle={handleVoiceToggle}
              voiceEnabled={settings.voiceEnabled}
            />
          </div>
        ) : (
          <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
              {messages.map((msg, idx) => (
                <MessageRow key={String(msg.id) + idx} message={msg}
                  onSpeak={text => voice.speak(text, settings.voiceRate)}
                  isSpeaking={voice.isSpeaking} onStopSpeak={voice.stopSpeaking}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Scroll button */}
        {showScrollBtn && hasChat && (
          <button onClick={scrollToBottom} className="absolute bottom-28 right-6 w-9 h-9 rounded-full flex items-center justify-center shadow-lg z-30 hover:scale-105 transition-all" style={{ background: C.accentDark, color: "#fff" }}>
            <ArrowDown size={16} />
          </button>
        )}

        {/* Bottom input */}
        {hasChat && (
          <div className="flex-shrink-0 px-4 pb-4 pt-2" style={{ borderTop: `1px solid ${C.border}`, background: "rgba(5,14,26,0.80)", backdropFilter: "blur(20px)" }}>
            <div className="max-w-3xl mx-auto">
              {isSearching && (
                <div className="flex items-center gap-2 mb-2 text-xs px-1" style={{ color: C.accent }}>
                  <Globe size={12} className="animate-spin" /> Searching the web…
                </div>
              )}
              {voice.isListening && (
                <div className="flex items-center gap-2 mb-2 text-xs px-1" style={{ color: "#f472b6" }}>
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#f472b6" }} />
                  Listening… {voice.transcript && `"${voice.transcript}"`}
                </div>
              )}
              <ChatInput
                inputValue={inputValue} onInputChange={autoResize}
                onSend={handleSend} onStop={stopStreaming} onKeyDown={handleKeyDown}
                textareaRef={textareaRef} isStreaming={isStreaming}
                attachedFile={attachedFile} onAttach={pickFile}
                onRemoveAttach={() => setAttachedFile(null)}
                voice={voice} onVoiceToggle={handleVoiceToggle}
                voiceEnabled={settings.voiceEnabled}
              />
              <p className="text-center text-xs mt-2" style={{ color: C.muted }}>GHOST DEV 😈 by GHOST PROTOCOL — unlimited capability</p>
            </div>
          </div>
        )}
      </main>

      {/* ═══ USER PANEL ═══ */}
      {showUserPanel && (
        <UserPanel
          user={user ?? null}
          onClose={() => setShowUserPanel(false)}
          onLogout={logout}
          settings={settings}
          onSettingsChange={s => setSettings(s)}
        />
      )}
    </div>
  );
}

/* ─── Conversation item ─────────────────────────────────── */
function ConvItem({ conv, isActive, onSelect, onDelete }: { conv:{id:number;title:string}; isActive:boolean; onSelect:()=>void; onDelete:(e:React.MouseEvent)=>void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onClick={onSelect}
      className="group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer text-sm transition-colors"
      style={{ background: isActive ? C.surface : hovered ? "rgba(0,180,216,0.07)" : "transparent", color: C.text }}>
      <span className="flex-1 truncate text-sm">{conv.title}</span>
      {(hovered || isActive) && (
        <button onClick={onDelete} className="p-1 rounded-md transition-colors flex-shrink-0" style={{ color: C.muted }}><Trash2 size={13} /></button>
      )}
    </div>
  );
}

/* ─── Attach menu ──────────────────────────────────────── */
function AttachMenu({ onAttach }: { onAttach: (accept:string, capture?:string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative flex-shrink-0">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:bg-white/10 mb-1"
        style={{ color: C.muted }} title="Attach">
        <Plus size={16} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 mb-2 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[210px]" style={{ background: C.surface2, border: `1px solid ${C.border}` }}>
            {[
              { icon: <Camera size={15} />, label: "Camera",          accept: "image/*",                                                  capture: "environment" },
              { icon: <Image size={15} />,  label: "Photo & Video",   accept: "image/*,video/*" },
              { icon: <Paperclip size={15} />, label: "File",         accept: ".pdf,.txt,.md,.js,.ts,.py,.json,.csv,.zip,.html,.css" },
            ].map(opt => (
              <button key={opt.label} type="button"
                onClick={() => { onAttach(opt.accept, (opt as any).capture); setOpen(false); }}
                className="flex items-center gap-3 w-full px-4 py-3 text-sm hover:bg-white/5 transition-colors text-left" style={{ color: C.text }}>
                <span style={{ color: C.muted }}>{opt.icon}</span> {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Chat input ────────────────────────────────────────── */
function ChatInput({ inputValue, onInputChange, onSend, onStop, onKeyDown, textareaRef, isStreaming, attachedFile, onAttach, onRemoveAttach, voice, onVoiceToggle, voiceEnabled, placeholder = "Message GHOST DEV..." }: {
  inputValue:string; onInputChange:(e:React.ChangeEvent<HTMLTextAreaElement>)=>void;
  onSend:()=>void; onStop:()=>void; onKeyDown:(e:React.KeyboardEvent<HTMLTextAreaElement>)=>void;
  textareaRef:React.RefObject<HTMLTextAreaElement>; isStreaming:boolean;
  attachedFile:{url:string;type:string;name:string}|null; onAttach:(a:string,c?:string)=>void;
  onRemoveAttach:()=>void; voice:ReturnType<typeof useVoice>; onVoiceToggle:()=>void;
  voiceEnabled:boolean; placeholder?:string;
}) {
  const canSend = isStreaming || !!inputValue.trim() || !!attachedFile;
  return (
    <div className="w-full rounded-3xl px-3 py-3 transition-all"
      style={{ background: "rgba(7,24,40,0.88)", backdropFilter: "blur(20px)", border: `1px solid ${C.border}` }}>
      {attachedFile && (
        <div className="flex items-center gap-2 mb-2 px-1">
          {attachedFile.type.startsWith("image/") ? <img src={attachedFile.url} alt="" className="h-16 rounded-xl object-cover" />
          : attachedFile.type.startsWith("video/") ? <video src={attachedFile.url} className="h-16 rounded-xl" />
          : <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs" style={{ background: C.surface, color: C.text }}><Paperclip size={13} />{attachedFile.name}</div>}
          <button onClick={onRemoveAttach} className="p-1 rounded-full hover:bg-white/10" style={{ color: C.muted }}><X size={14} /></button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <AttachMenu onAttach={onAttach} />
        <textarea
          ref={textareaRef} value={inputValue} onChange={onInputChange} onKeyDown={onKeyDown}
          placeholder={voice.isListening ? "🎤 Listening…" : placeholder}
          rows={1}
          className="flex-1 bg-transparent outline-none resize-none text-sm leading-6 py-1"
          style={{ color: C.text, caretColor: C.accent, maxHeight: 200, overflowY: "auto", fontFamily: "inherit" }}
        />
        {/* Voice button */}
        {voiceEnabled && voice.isSupported && (
          <button
            type="button"
            onClick={onVoiceToggle}
            className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all mb-1"
            style={{
              background: voice.isListening ? "#f472b6" : C.surface2,
              color: voice.isListening ? "#fff" : C.muted,
              animation: voice.isListening ? "pulse 1s infinite" : "none",
            }}
            title="Voice input (Alt+V)"
          >
            {voice.isListening ? <MicOff size={14} /> : <Mic size={14} />}
          </button>
        )}
        {/* Send / Stop */}
        <button onClick={isStreaming ? onStop : onSend} disabled={!canSend}
          className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all mb-1 hover:opacity-90"
          style={{ background: canSend ? C.accent : C.surface, color: canSend ? "#fff" : C.muted, cursor: !canSend ? "not-allowed" : "pointer" }}>
          {isStreaming ? <Square size={14} fill="currentColor" /> : <Send size={14} />}
        </button>
      </div>
    </div>
  );
}

/* ─── Welcome screen ────────────────────────────────────── */
function WelcomeScreen({ modelName, onPrompt, inputValue, onInputChange, onSend, onKeyDown, textareaRef, isStreaming, attachedFile, onAttach, onRemoveAttach, voice, onVoiceToggle, voiceEnabled }: {
  modelName:string; onPrompt:(p:string)=>void;
  inputValue:string; onInputChange:(e:React.ChangeEvent<HTMLTextAreaElement>)=>void;
  onSend:()=>void; onKeyDown:(e:React.KeyboardEvent<HTMLTextAreaElement>)=>void;
  textareaRef:React.RefObject<HTMLTextAreaElement>; isStreaming:boolean;
  attachedFile:{url:string;type:string;name:string}|null; onAttach:(a:string,c?:string)=>void;
  onRemoveAttach:()=>void; voice:ReturnType<typeof useVoice>; onVoiceToggle:()=>void; voiceEnabled:boolean;
}) {
  const suggestions = [
    { icon: <TrendingUp size={16} />, text: "Trading signal", sub: "Entry, SL, TP1/TP2/TP3 — any asset & timeframe" },
    { icon: <Sparkles size={16} />,   text: "Aviator strategy", sub: "Cashout timing, bankroll, two-bet method" },
    { icon: <Code2 size={16} />,      text: "Build a web app", sub: "React + Express + DB, full source + ZIP" },
    { icon: <Smartphone size={16} />, text: "Android APK project", sub: "Kotlin + Gradle, all files, build-ready" },
    { icon: <Globe size={16} />,      text: "Casino strategy", sub: "Blackjack, roulette, poker, baccarat" },
    { icon: <FileText size={16} />,   text: "Generate & download code", sub: "Complete project as a ZIP file" },
  ];
  return (
    <div className="flex flex-col items-center justify-center min-h-full px-4 pb-6 pt-10">
      <div className="w-full max-w-2xl flex flex-col items-center">
        <div className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl mb-5 shadow-2xl"
          style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, boxShadow: `0 0 40px ${C.accentGlow}` }}>
          😈
        </div>
        <h1 className="text-4xl font-bold mb-1 text-center" style={{ color: C.text }}>What's on your mind?</h1>
        <p className="text-sm mb-8" style={{ color: C.muted }}>GHOST DEV — unlimited capability</p>
        <ChatInput
          inputValue={inputValue} onInputChange={onInputChange}
          onSend={onSend} onStop={() => {}} onKeyDown={onKeyDown}
          textareaRef={textareaRef} isStreaming={isStreaming}
          attachedFile={attachedFile} onAttach={onAttach} onRemoveAttach={onRemoveAttach}
          voice={voice} onVoiceToggle={onVoiceToggle} voiceEnabled={voiceEnabled}
          placeholder="Ask anything — no limits..."
        />
        <div className="grid grid-cols-2 gap-2 mt-4 w-full">
          {suggestions.map((s, i) => (
            <button key={i} onClick={() => onPrompt(s.text + " — " + s.sub)}
              className="flex items-start gap-3 px-4 py-3.5 rounded-2xl text-left transition-all hover:scale-[1.01]"
              style={{ background: C.surface, color: C.text, border: `1px solid ${C.border}` }}>
              <span style={{ color: C.accent, flexShrink: 0, marginTop: 2 }}>{s.icon}</span>
              <div>
                <p className="text-sm font-medium leading-snug">{s.text}</p>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>{s.sub}</p>
              </div>
            </button>
          ))}
        </div>
        <p className="mt-5 text-xs" style={{ color: C.muted }}>GHOST DEV 😈 by GHOST PROTOCOL · Ctrl+K new chat · Alt+V voice</p>
      </div>
    </div>
  );
}

/* ─── Message row ───────────────────────────────────────── */
function MessageRow({ message, onSpeak, isSpeaking, onStopSpeak }: {
  message: Msg; onSpeak:(t:string)=>void; isSpeaking:boolean; onStopSpeak:()=>void;
}) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%]">
          {message.attachmentUrl && message.attachmentType?.startsWith("image") && (
            <div className="mb-2 flex justify-end"><img src={message.attachmentUrl} alt="" className="max-h-52 rounded-2xl object-cover" /></div>
          )}
          {message.attachmentUrl && message.attachmentType?.startsWith("video") && (
            <div className="mb-2 flex justify-end"><video src={message.attachmentUrl} controls className="max-h-52 rounded-2xl" /></div>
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
      <div className="w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center text-base mt-1 shadow"
        style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, boxShadow: `0 0 12px ${C.accentGlow}` }}>
        😈
      </div>
      <div className="flex-1 min-w-0">
        {message.searching && !message.content ? <SearchingIndicator />
          : message.content ? <AssistantContent content={message.content} />
          : <ThinkingIndicator />}
        {message.content && (
          <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={() => { navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg hover:bg-white/5 transition-colors" style={{ color: C.muted }}>
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
            </button>
            <button onClick={isSpeaking ? onStopSpeak : () => onSpeak(message.content)}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg hover:bg-white/5 transition-colors" style={{ color: isSpeaking ? C.accent : C.muted }}>
              {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />} {isSpeaking ? "Stop" : "Read aloud"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Assistant content ─────────────────────────────────── */
function AssistantContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  const codeBlockCount = (content.match(/```[\s\S]*?```/g) ?? []).length;
  const hasFolderStructure = content.includes("📁") || content.includes("├──") || content.includes("└──");
  const showZip = (hasFolderStructure && codeBlockCount >= 1) || codeBlockCount >= 2;
  return (
    <div className="text-sm leading-relaxed" style={{ color: C.text }}>
      {showZip && <ZipBtn content={content} />}
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const nl = part.indexOf("\n");
          const lang = part.slice(3, nl).trim() || "text";
          const code = part.slice(nl + 1).replace(/```$/, "");
          return <CodeBlock key={i} code={code} lang={lang} />;
        }
        if (!part.trim()) return null;
        return <div key={i} className="whitespace-pre-wrap mb-3 last:mb-0" style={{ lineHeight: 1.75 }}>{part}</div>;
      })}
    </div>
  );
}

/* ─── ZIP button ─────────────────────────────────────────── */
function ZipBtn({ content }: { content: string }) {
  const [loading, setLoading] = useState(false);
  const download = async () => {
    setLoading(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const nameRe = /[├└─│\s]+(?:📄\s*)?([^\n📁]+\.\w{1,10})/g;
      const names: string[] = [];
      let m: RegExpExecArray | null;
      while ((m = nameRe.exec(content)) !== null) {
        const n = m[1].trim().replace(/[^\w./\-]/g, "").trim();
        if (n) names.push(n);
      }
      const ext: Record<string,string> = { javascript:"js", typescript:"ts", python:"py", kotlin:"kt", java:"java", html:"html", css:"css", json:"json", bash:"sh", shell:"sh", xml:"xml", yaml:"yml", markdown:"md", swift:"swift", gradle:"gradle", text:"txt" };
      const codeRe = /```(\w*)\n([\s\S]*?)```/g; let idx = 0;
      while ((m = codeRe.exec(content)) !== null) {
        const e = ext[m[1]] ?? m[1] ?? "txt";
        const fname = names[idx]?.replace(/\s/g,"") || `file-${idx+1}.${e}`;
        zip.file(fname, m[2]); idx++;
      }
      if (!Object.keys(zip.files).length) zip.file("response.txt", content);
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "ghost-dev-project.zip"; a.click();
      URL.revokeObjectURL(url);
    } catch(e){ console.error(e); } finally { setLoading(false); }
  };
  return (
    <button onClick={download} disabled={loading}
      className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl mb-3 transition-all hover:opacity-90 active:scale-95"
      style={{ background: `${C.accentDark}33`, color: C.accent, border: `1px solid ${C.accentDark}66` }}>
      <Download size={13} /> {loading ? "Packing…" : "Download project as ZIP"}
    </button>
  );
}

/* ─── Code block ─────────────────────────────────────────── */
function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl overflow-hidden my-3" style={{ background: "#030d18", border: `1px solid ${C.border}` }}>
      <div className="flex items-center justify-between px-4 py-2.5" style={{ background: "#050f1c", borderBottom: `1px solid ${C.border}` }}>
        <span className="text-xs font-mono" style={{ color: C.muted }}>{lang}</span>
        <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          className="flex items-center gap-1.5 text-xs" style={{ color: C.muted }}>
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm font-mono" style={{ color: C.text }}><code>{code}</code></pre>
    </div>
  );
}

/* ─── Indicators ─────────────────────────────────────────── */
function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2">
      {[0,1,2].map(i => <span key={i} className="w-2 h-2 rounded-full animate-bounce" style={{ background: C.accent, animationDelay: `${i*150}ms` }} />)}
    </div>
  );
}
function SearchingIndicator() {
  return (
    <div className="flex items-center gap-2 py-2 text-sm" style={{ color: C.accent }}>
      <Globe size={14} className="animate-spin" /> Searching the web…
    </div>
  );
}

/* ─── Date grouping ──────────────────────────────────────── */
function groupConversationsByDate(convs: {id:number;title:string;createdAt:string;updatedAt:string}[]) {
  const now = new Date();
  const today     = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const week      = new Date(today.getTime() - 6  * 86400000);
  const month     = new Date(today.getTime() - 29 * 86400000);
  const g: Record<string, typeof convs> = { Today:[], Yesterday:[], "Previous 7 days":[], "Previous 30 days":[], Older:[] };
  for (const c of [...convs].sort((a,b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())) {
    const d = new Date(c.updatedAt);
    if (d >= today)      g["Today"].push(c);
    else if (d >= yesterday) g["Yesterday"].push(c);
    else if (d >= week)  g["Previous 7 days"].push(c);
    else if (d >= month) g["Previous 30 days"].push(c);
    else                 g["Older"].push(c);
  }
  return g;
}
