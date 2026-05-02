import { Router, type IRouter } from "express";
import { desc, count, sql } from "drizzle-orm";
import { db, conversations, messages, apiKeys } from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/stats", async (_req, res): Promise<void> => {
  const [totalConvs] = await db.select({ count: count() }).from(conversations);
  const [totalMsgs] = await db.select({ count: count() }).from(messages);
  const [totalKeys] = await db.select({ count: count() }).from(apiKeys);

  const [msgs24h] = await db
    .select({ count: count() })
    .from(messages)
    .where(sql`created_at > now() - interval '24 hours'`);

  const [msgs7d] = await db
    .select({ count: count() })
    .from(messages)
    .where(sql`created_at > now() - interval '7 days'`);

  const topModelRows = await db
    .select({
      model: conversations.model,
      count: count(),
    })
    .from(conversations)
    .groupBy(conversations.model)
    .orderBy(desc(count()))
    .limit(1);

  const topModel = topModelRows[0]?.model ?? "gpt-5.4";

  const totalConversations = Number(totalConvs.count);
  const totalMessages = Number(totalMsgs.count);
  const avgMessagesPerConversation =
    totalConversations > 0
      ? Number((totalMessages / totalConversations).toFixed(1))
      : 0;

  res.json({
    totalConversations,
    totalMessages,
    totalApiKeys: Number(totalKeys.count),
    messagesLast24h: Number(msgs24h.count),
    messagesLast7d: Number(msgs7d.count),
    topModel,
    avgMessagesPerConversation,
  });
});

router.get("/admin/users", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      sessionId: conversations.sessionId,
      conversationCount: count(conversations.id),
    })
    .from(conversations)
    .groupBy(conversations.sessionId)
    .orderBy(desc(count(conversations.id)));

  const result = await Promise.all(
    rows.map(async (row) => {
      const convIds = await db
        .select({ id: conversations.id })
        .from(conversations)
        .where(sql`session_id = ${row.sessionId}`);

      const idList = convIds.map((c) => c.id);

      let messageCount = 0;
      let lastActive = new Date(0);

      if (idList.length > 0) {
        const [msgCount] = await db
          .select({ count: count() })
          .from(messages)
          .where(sql`conversation_id = ANY(${idList})`);
        messageCount = Number(msgCount.count);

        const [lastMsg] = await db
          .select({ createdAt: messages.createdAt })
          .from(messages)
          .where(sql`conversation_id = ANY(${idList})`)
          .orderBy(desc(messages.createdAt))
          .limit(1);
        lastActive = lastMsg?.createdAt ?? new Date();
      }

      return {
        sessionId: row.sessionId,
        conversationCount: Number(row.conversationCount),
        messageCount,
        lastActive,
      };
    })
  );

  res.json(result);
});

router.get("/admin/conversations", async (req, res): Promise<void> => {
  const limit = req.query.limit ? Number(req.query.limit) : 50;

  const rows = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      model: conversations.model,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
      messageCount: count(messages.id),
    })
    .from(conversations)
    .leftJoin(messages, sql`messages.conversation_id = conversations.id`)
    .groupBy(conversations.id)
    .orderBy(desc(conversations.updatedAt))
    .limit(limit);

  const result = rows.map((row) => ({
    ...row,
    messageCount: Number(row.messageCount),
    lastMessage: null,
  }));

  res.json(result);
});

export default router;
