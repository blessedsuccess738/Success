import { Router, type IRouter } from "express";
import healthRouter from "./health";
import modelsRouter from "./models";
import conversationsRouter from "./conversations";
import chatRouter from "./chat";
import completionsRouter from "./completions";
import apiKeysRouter from "./api-keys";
import adminRouter from "./admin";
import usageRouter from "./usage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(modelsRouter);
router.use(conversationsRouter);
router.use(chatRouter);
router.use(completionsRouter);
router.use(apiKeysRouter);
router.use(adminRouter);
router.use(usageRouter);

export default router;
