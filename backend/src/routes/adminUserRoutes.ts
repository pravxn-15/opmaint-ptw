import { Router } from "express";
import {
  getAllUsers,
  createUser,
  updateUser,
  updateUserStatus,
} from "../controllers/adminUserController";
import { protect } from "../middleware/authMiddleware";
import { authorize } from "../middleware/roleMiddleware";

const router = Router();

router.use(protect);

router.get("/", authorize("ADMIN"), getAllUsers);

router.post("/", authorize("ADMIN"), createUser);
router.patch("/:id", authorize("ADMIN"),updateUser);
router.patch("/:id/status", authorize("ADMIN"), updateUserStatus);

export default router;