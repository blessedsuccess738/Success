import { Router, type IRouter } from "express";

const router: IRouter = Router();

const MODELS = [
  {
    id: "gpt-5.4",
    name: "SUCCESS DEV Ultra",
    description: "Most capable model. Best for complex reasoning and analysis.",
    contextWindow: 128000,
    supportsVision: true,
    supportsFiles: true,
  },
  {
    id: "gpt-5.2",
    name: "SUCCESS DEV Pro",
    description: "Great for most tasks. Balanced performance and speed.",
    contextWindow: 128000,
    supportsVision: true,
    supportsFiles: true,
  },
  {
    id: "gpt-5-mini",
    name: "SUCCESS DEV Fast",
    description: "Fast and cost-effective for high-volume tasks.",
    contextWindow: 64000,
    supportsVision: true,
    supportsFiles: false,
  },
  {
    id: "gpt-5-nano",
    name: "SUCCESS DEV Nano",
    description: "Fastest model. Best for simple tasks and quick responses.",
    contextWindow: 32000,
    supportsVision: false,
    supportsFiles: false,
  },
  {
    id: "o4-mini",
    name: "SUCCESS DEV Reason",
    description: "Best thinking model for complex reasoning and math.",
    contextWindow: 128000,
    supportsVision: true,
    supportsFiles: true,
  },
  {
    id: "o3",
    name: "SUCCESS DEV Think",
    description: "Advanced thinking model. Slower but more intelligent.",
    contextWindow: 200000,
    supportsVision: true,
    supportsFiles: true,
  },
];

router.get("/models", async (_req, res): Promise<void> => {
  res.json(MODELS);
});

export default router;
export { MODELS };
