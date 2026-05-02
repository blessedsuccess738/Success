import { Router, type IRouter } from "express";
import { count, sql } from "drizzle-orm";
import { db, conversations, messages } from "@workspace/db";

const router: IRouter = Router();

router.get("/usage/summary", async (_req, res): Promise<void> => {
  const [totalMsgs] = await db.select({ count: count() }).from(messages);
  const [totalConvs] = await db.select({ count: count() }).from(conversations);

  const modelRows = await db
    .select({
      model: conversations.model,
      msgCount: count(messages.id),
    })
    .from(conversations)
    .leftJoin(messages, sql`messages.conversation_id = conversations.id`)
    .groupBy(conversations.model);

  const messagesByModel: Record<string, number> = {};
  for (const row of modelRows) {
    messagesByModel[row.model] = Number(row.msgCount);
  }

  const dailyRows = await db.execute(
    sql`
      SELECT
        to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') as date,
        COUNT(*) as count
      FROM messages
      WHERE created_at > now() - interval '30 days'
      GROUP BY date
      ORDER BY date ASC
    `
  );

  const dailyMessages = (dailyRows.rows as Array<{ date: string; count: string }>).map((r) => ({
    date: r.date,
    count: Number(r.count),
  }));

  res.json({
    totalMessages: Number(totalMsgs.count),
    totalConversations: Number(totalConvs.count),
    messagesByModel,
    dailyMessages,
  });
});

export default router;
