
import { Router } from "express";
import { addWorkLog } from "../controllers/workLogController";

import {
  createPermit,
  getPermits,
  getPermitById,
  submitPermit,
  activatePermit,
suspendPermit,
resumePermit,
completePermit,
verifyPermit,
 getPermitAuditLogs,
} from "../controllers/permitController";

import {
  approvePermit,
  rejectPermit,
} from "../controllers/approvalController";

import { protect } from "../middleware/authMiddleware";

const router = Router();

router.use(protect);

router.post("/", createPermit);
router.get("/", getPermits);
router.get("/:id", getPermitById);

router.patch("/:id/submit", submitPermit);
router.patch("/:id/approve", approvePermit);
router.patch("/:id/reject", rejectPermit);
router.patch("/:id/activate", activatePermit);
router.post("/:id/work-logs", addWorkLog);
router.patch("/:id/suspend", suspendPermit);
router.patch("/:id/resume", resumePermit);
router.patch("/:id/complete", completePermit);
router.patch("/:id/verify", verifyPermit);
router.get("/:id/audit-logs", getPermitAuditLogs);

export default router;
