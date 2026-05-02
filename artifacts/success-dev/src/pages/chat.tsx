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
  Settings,
  MessageSquare,
  Shield,
  Paperclip,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ChatPage() {
  const [activeConvId, setActiveConvId] = useState<number | undefined>();
  const [selectedModel, setSelectedModel] = useState("gpt-5.4");
  const [inputValue, setInputValue] = useState("");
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
  }, [activeConversation?.id, activeConversation?.messages?.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleNewConversation = useCallback(async () => {
    createConversation.mutate(
      { data: { title: "New conversation", model: selectedModel } },
      {
        onSuccess: (conv) => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          setActiveConvId(conv.id);
          setMessages([]);
        },
        onError: () => toast({ variant: "destructive", title: "Failed to create conversation" }),
      }
    );
  }, [selectedModel, createConversation, queryClient, toast, setMessages]);

  const handleDeleteConversation = useCallback(
    (id: number, e: React.MouseEvent) => {
      e.stopPropagation();
      deleteConversation.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
            if (activeConvId === id) {
              setActiveConvId(undefined);
              setMessages([]);
            }
          },
        }
      );
    },
    [deleteConversation, queryClient, activeConvId, setMessages]
  );

  const handleSend = useCallback(async () => {
    const content = inputValue.trim();
    if (!content || isStreaming) return;

    let convId = activeConvId;

    if (!convId) {
      const shortTitle = content.slice(0, 50) + (content.length > 50 ? "..." : "");
      await new Promise<void>((resolve) => {
        createConversation.mutate(
          { data: { title: shortTitle, model: selectedModel } },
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

    if (!convId) return;
    setInputValue("");
    await sendMessage(content, selectedModel);
  }, [inputValue, isStreaming, activeConvId, selectedModel, createConversation, queryClient, sendMessage, toast]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const currentModel = models?.find((m) => m.id === selectedModel);

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden dark">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-border bg-sidebar">
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="font-bold text-sm tracking-wider text-sidebar-foreground">SUCCESS DEV</span>
          </div>
          <p className="text-xs text-muted-foreground font-mono tracking-widest">by GHOST PROTOCOL</p>
        </div>

        {/* New Chat Button */}
        <div className="p-3">
          <Button
            data-testid="button-new-chat"
            className="w-full gap-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20"
            variant="ghost"
            onClick={handleNewConversation}
          >
            <Plus className="w-4 h-4" />
            New Chat
          </Button>
        </div>

        {/* Conversation List */}
        <ScrollArea className="flex-1 px-2">
          {convsLoading ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <div className="space-y-1 pb-4">
              {(conversations ?? []).map((conv) => (
                <div
                  key={conv.id}
                  data-testid={`conversation-item-${conv.id}`}
                  onClick={() => setActiveConvId(conv.id)}
                  className={`group flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer transition-all ${
                    activeConvId === conv.id
                      ? "bg-primary/10 border border-primary/20 text-primary"
                      : "hover:bg-secondary text-sidebar-foreground"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
                  <span className="text-xs truncate flex-1">{conv.title}</span>
                  <button
                    data-testid={`button-delete-conv-${conv.id}`}
                    onClick={(e) => handleDeleteConversation(conv.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-destructive transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {!convsLoading && (!conversations || conversations.length === 0) && (
                <p className="text-xs text-muted-foreground text-center py-8 px-4">
                  No conversations yet. Start a new chat.
                </p>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        <div className="p-3 border-t border-border">
          <Button
            data-testid="button-admin"
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground text-xs gap-2"
            onClick={() => setLocation("/admin")}
          >
            <Shield className="w-3.5 h-3.5" />
            Admin Panel
          </Button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-background/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            {activeConversation && (
              <span className="text-sm font-medium text-foreground truncate max-w-sm">
                {activeConversation.title}
              </span>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                data-testid="button-model-selector"
                variant="outline"
                size="sm"
                className="gap-2 bg-secondary border-border text-sm font-mono"
              >
                {currentModel?.name ?? selectedModel}
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {(models ?? []).map((m) => (
                <DropdownMenuItem
                  key={m.id}
                  data-testid={`model-option-${m.id}`}
                  onClick={() => setSelectedModel(m.id)}
                  className={`flex flex-col items-start gap-0.5 ${selectedModel === m.id ? "bg-primary/10 text-primary" : ""}`}
                >
                  <span className="font-medium text-sm">{m.name}</span>
                  <span className="text-xs text-muted-foreground">{m.description}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 px-4 py-6">
          {!activeConvId && messages.length === 0 ? (
            <WelcomeScreen onStart={handleNewConversation} modelName={currentModel?.name} />
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((msg, idx) => (
                <MessageBubble key={msg.id ?? idx} message={msg} />
              ))}
              {isStreaming && messages[messages.length - 1]?.role === "assistant" && messages[messages.length - 1]?.content === "" && (
                <TypingIndicator />
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input */}
        <div className="p-4 border-t border-border bg-background/50 backdrop-blur-sm">
          <div className="max-w-3xl mx-auto">
            <div className="relative flex flex-col gap-2 bg-secondary rounded-xl border border-border p-3 focus-within:border-primary/50 transition-colors">
              <Textarea
                ref={textareaRef}
                data-testid="input-message"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message SUCCESS DEV..."
                className="min-h-[60px] max-h-[200px] resize-none border-0 bg-transparent p-0 text-sm focus-visible:ring-0 shadow-none placeholder:text-muted-foreground"
                rows={2}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground font-mono">
                    {currentModel?.name}
                  </span>
                </div>
                <Button
                  data-testid="button-send"
                  onClick={isStreaming ? stopStreaming : handleSend}
                  size="sm"
                  className={`gap-2 ${isStreaming ? "bg-destructive/20 text-destructive hover:bg-destructive/30" : ""}`}
                  disabled={!isStreaming && !inputValue.trim()}
                >
                  {isStreaming ? (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </>
                  )}
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground text-center mt-2">
              Press Enter to send, Shift+Enter for newline
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function WelcomeScreen({ onStart, modelName }: { onStart: () => void; modelName?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center mb-6">
        <div className="w-6 h-6 rounded-full bg-primary animate-pulse" />
      </div>
      <h1 className="text-3xl font-bold mb-2 tracking-tight">SUCCESS DEV</h1>
      <p className="text-muted-foreground mb-1 text-sm">Advanced AI Assistant</p>
      <p className="text-xs text-muted-foreground/60 font-mono mb-8">by GHOST PROTOCOL</p>
      <p className="text-sm text-muted-foreground max-w-sm mb-8">
        Ask anything — coding, analysis, writing, reasoning, math. Your intelligent assistant is ready.
      </p>
      <Button onClick={onStart} className="gap-2" size="lg">
        <Plus className="w-4 h-4" />
        Start a conversation
      </Button>
      <p className="text-xs text-muted-foreground mt-4 font-mono">
        Currently using {modelName ?? "SUCCESS DEV Ultra"}
      </p>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-4 max-w-3xl">
      <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
        <div className="w-3 h-3 rounded-full bg-primary" />
      </div>
      <div className="flex items-center gap-1 px-4 py-3 bg-card rounded-xl border border-border">
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: { id: string | number; role: string; content: string; createdAt: string } }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isUser = message.role === "user";

  return (
    <div className={`flex gap-4 group ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
        isUser
          ? "bg-primary text-primary-foreground"
          : "bg-primary/10 border border-primary/20"
      }`}>
        {isUser ? (
          <span className="text-xs font-bold">U</span>
        ) : (
          <div className="w-3 h-3 rounded-full bg-primary" />
        )}
      </div>

      {/* Content */}
      <div className={`flex-1 max-w-2xl ${isUser ? "flex flex-col items-end" : ""}`}>
        <div className={`relative px-4 py-3 rounded-xl text-sm leading-relaxed ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-card border border-border text-foreground"
        }`}>
          {message.content ? (
            <FormattedContent content={message.content} isUser={isUser} />
          ) : (
            <span className="opacity-50">...</span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            data-testid={`button-copy-${message.id}`}
            onClick={handleCopy}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <span className="text-xs text-muted-foreground/60">
            {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      </div>
    </div>
  );
}

function FormattedContent({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) {
    return <span className="whitespace-pre-wrap">{content}</span>;
  }

  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2">
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.split("\n");
          const lang = lines[0].slice(3).trim();
          const code = lines.slice(1, -1).join("\n");
          return (
            <CodeBlock key={i} code={code} lang={lang} />
          );
        }
        if (!part.trim()) return null;
        return (
          <span key={i} className="whitespace-pre-wrap block">{part}</span>
        );
      })}
    </div>
  );
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-lg overflow-hidden border border-border my-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-secondary/50 border-b border-border">
        <span className="text-xs font-mono text-muted-foreground">{lang || "code"}</span>
        <button
          onClick={handleCopy}
          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs font-mono bg-background/50 text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}
