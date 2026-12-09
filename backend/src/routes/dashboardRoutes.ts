import { Router } from "express";
import { getAdminDashboard } from "../controllers/dashboardController";
import { protect } from "../middleware/authMiddleware";
import { authorize } from "../middleware/roleMiddleware";
import { getAreaOwnerDashboard } from "../controllers/areaOwnerDashboardController";
import { getSafetyOfficerDashboard } from "../controllers/safetyOfficerDashboardController";
import { getRequesterDashboard } from "../controllers/requesterDashboardController";

const router = Router();

router.use(protect);

router.get("/admin", authorize("ADMIN"), getAdminDashboard);

router.get(
  "/area-owner",
  authorize("AREA_OWNER"),
  getAreaOwnerDashboard
);

router.get(
  "/safety-officer",
  authorize("SAFETY_OFFICER"),
  getSafetyOfficerDashboard
);

router.get(
  "/requester",
  authorize("REQUESTER"),
  getRequesterDashboard
);

export default router;