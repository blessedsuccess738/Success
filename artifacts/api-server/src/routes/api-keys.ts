import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, apiKeys } from "@workspace/db";
import {
  CreateApiKeyBody,
  DeleteApiKeyParams,
} from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

router.get("/api-keys", async (_req, res): Promise<void> => {
  const keys = await db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      isActive: apiKeys.isActive,
      lastUsedAt: apiKeys.lastUsedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .orderBy(apiKeys.createdAt);

  res.json(keys);
});

router.post("/api-keys", async (req, res): Promise<void> => {
  const parsed = CreateApiKeyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const rawKey = `sdev-${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 12) + "...";
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

  const [key] = await db
    .insert(apiKeys)
    .values({
      name: parsed.data.name,
      keyPrefix,
      keyHash,
      isActive: true,
    })
    .returning();

  res.status(201).json({
    id: key.id,
    name: key.name,
    keyPrefix: key.keyPrefix,
    secretKey: rawKey,
    createdAt: key.createdAt,
    isActive: key.isActive,
  });
});

router.delete("/api-keys/:id", async (req, res): Promise<void> => {
  const params = DeleteApiKeyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [key] = await db
    .delete(apiKeys)
    .where(eq(apiKeys.id, params.data.id))
    .returning();

  if (!key) {
    res.status(404).json({ error: "API key not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
