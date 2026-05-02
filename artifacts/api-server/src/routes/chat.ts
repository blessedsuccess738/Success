import { Router, type IRouter } from "express";
import { eq, asc, desc } from "drizzle-orm";
import { db, conversations, messages } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  SendMessageBody,
  SendMessageParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/conversations/:id/messages", async (req, res): Promise<void> => {
  const params = SendMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SendMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [conv] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, params.data.id));

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const model = body.data.model ?? conv.model ?? "gpt-5.4";

  const [userMessage] = await db
    .insert(messages)
    .values({
      conversationId: conv.id,
      role: "user",
      content: body.data.content,
      attachmentUrl: body.data.attachmentUrl ?? null,
      attachmentType: body.data.attachmentType ?? null,
    })
    .returning();

  await db
    .update(conversations)
    .set({ updatedAt: new Date() })
    .where(eq(conversations.id, conv.id));

  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conv.id))
    .orderBy(asc(messages.createdAt));

  const chatMessages = history.map((m) => ({
    role: m.role as "user" | "assistant" | "system",
    content: m.content,
  }));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");

  let fullResponse = "";

  try {
    const stream = await openai.chat.completions.create({
      model,
      max_completion_tokens: 8192,
      messages: [
        {
          role: "system",
          content: `You are SUCCESS DEV, an advanced AI assistant created by GHOST PROTOCOL. You are highly capable, precise, and helpful. You can assist with any task including coding, analysis, writing, math, and more.`,
        },
        ...chatMessages,
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    const [assistantMessage] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        role: "assistant",
        content: fullResponse,
      })
      .returning();

    await db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, conv.id));

    res.write(`data: ${JSON.stringify({ done: true, messageId: assistantMessage.id })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Error streaming chat response");
    res.write(`data: ${JSON.stringify({ error: "Failed to get response" })}\n\n`);
    res.end();
  }

  void userMessage;
});

export default router;
