import { useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetConversationQueryKey, getListConversationsQueryKey } from "@workspace/api-client-react";

type Message = {
  id: number | string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  searching?: boolean;
};

type AttachedFile = {
  url: string;
  type: string;
  name: string;
};

export function useChatStream(conversationId?: number) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const queryClient = useQueryClient();
  const abortControllerRef = useRef<AbortController | null>(null);

  // sendMessage accepts an explicit targetConvId so new-conversation sends
  // don't rely on a stale React state closure (the common new-chat bug).
  const sendMessage = useCallback(
    async (
      content: string,
      model?: string,
      attachment?: AttachedFile,
      targetConvId?: number,
    ) => {
      const convId = targetConvId ?? conversationId;
      if (!convId) return;

      const newMessage: Message = {
        id: `temp-${Date.now()}`,
        role: "user",
        content,
        createdAt: new Date().toISOString(),
        attachmentUrl: attachment?.url ?? null,
        attachmentType: attachment?.type ?? null,
      };

      const assistantMessageId = `temp-ast-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        newMessage,
        {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          createdAt: new Date().toISOString(),
        },
      ]);

      setIsStreaming(true);
      setIsSearching(false);
      abortControllerRef.current = new AbortController();

      try {
        const body: Record<string, unknown> = { content, model };
        if (attachment) {
          body.attachmentUrl = attachment.url;
          body.attachmentType = attachment.type;
        }

        const response = await fetch(`/api/conversations/${convId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abortControllerRef.current.signal,
          credentials: "include",
        });

        if (!response.ok) throw new Error("Failed to send message");

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let done = false;

        while (reader && !done) {
          const { value, done: doneReading } = await reader.read();
          done = doneReading;

          if (value) {
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                const data = line.slice(6);
                if (data === "[DONE]") { done = true; break; }
                try {
                  const parsed = JSON.parse(data);
                  if (parsed.searching) {
                    setIsSearching(true);
                    setMessages((prev) =>
                      prev.map((msg) =>
                        msg.id === assistantMessageId
                          ? { ...msg, searching: true }
                          : msg
                      )
                    );
                  }
                  if (parsed.content) {
                    setIsSearching(false);
                    setMessages((prev) =>
                      prev.map((msg) =>
                        msg.id === assistantMessageId
                          ? {
                              ...msg,
                              content: msg.content + parsed.content,
                              searching: false,
                            }
                          : msg
                      )
                    );
                  }
                  if (parsed.done) done = true;
                } catch {
                  // ignore incomplete JSON chunks
                }
              }
            }
          }
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name !== "AbortError") {
          console.error("Chat stream error:", error);
        }
      } finally {
        setIsStreaming(false);
        setIsSearching(false);
        abortControllerRef.current = null;
        queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(convId) });
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      }
    },
    [conversationId, queryClient]
  );

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return { messages, setMessages, sendMessage, isStreaming, isSearching, stopStreaming };
}
