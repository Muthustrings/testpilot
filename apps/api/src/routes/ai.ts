import { Router, Request, Response } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { generateStepsFromGoal } from "../services/aiAuthoring.js";
import { generateRepairProposal } from "../services/aiRepair.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

const authorStepsSchema = z.object({
  goal: z.string().min(1).max(2000),
  url: z.string().url().max(500),
});

router.post("/author-steps", validate(authorStepsSchema), async (req: Request, res: Response) => {
  const { goal, url } = req.body;
  const steps = await generateStepsFromGoal(goal, url);
  res.json({ success: true, data: { steps } });
});

const repairProposalSchema = z.object({
  runId: z.string().uuid(),
});

router.post("/repair-proposal", validate(repairProposalSchema), async (req: Request, res: Response) => {
  const proposal = await generateRepairProposal(req.body.runId);
  res.json({ success: true, data: proposal });
});

export default router;
