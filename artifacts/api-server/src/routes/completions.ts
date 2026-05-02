import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, apiKeys } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import crypto from "crypto";

const router: IRouter = Router();

async function validateApiKey(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const key = authHeader.slice(7);
  const keyHash = crypto.createHash("sha256").update(key).digest("hex");

  const [found] = await db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.keyHash, keyHash));

  if (!found || !found.isActive) {
    return false;
  }

  await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, found.id));

  return true;
}

router.post("/chat/completions", async (req, res): Promise<void> => {
  const isValid = await validateApiKey(req.headers.authorization);
  if (!isValid) {
    res.status(401).json({ error: "Unauthorized. Provide a valid Bearer API key." });
    return;
  }

  const { model, messages, stream, max_tokens } = req.body;

  if (!model || !messages || !Array.isArray(messages)) {
    res.status(400).json({ error: "model and messages are required" });
    return;
  }

  const systemMessages = [
    {
      role: "system" as const,
      content: `You are SUCCESS DEV, an advanced AI assistant created by GHOST PROTOCOL. You are highly capable, precise, and helpful.`,
    },
    ...messages,
  ];

  if (stream) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    try {
      const streamResp = await openai.chat.completions.create({
        model: model ?? "gpt-5.4",
        max_completion_tokens: max_tokens ?? 8192,
        messages: systemMessages,
        stream: true,
      });

      for await (const chunk of streamResp) {
        res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      }
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err) {
      req.log.error({ err }, "Streaming error");
      res.write(`data: ${JSON.stringify({ error: "Stream error" })}\n\n`);
      res.end();
    }
  } else {
    try {
      const response = await openai.chat.completions.create({
        model: model ?? "gpt-5.4",
        max_completion_tokens: max_tokens ?? 8192,
        messages: systemMessages,
        stream: false,
      });
      res.json(response);
    } catch (err) {
      req.log.error({ err }, "Completion error");
      res.status(500).json({ error: "Failed to get completion" });
    }
  }
});

export default router;
