
import { Response } from "express";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";

export const getRequesterDashboard = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "REQUESTER") {
      return res.status(403).json({
        message: "Only Requesters can access this dashboard",
      });
    }

    const requesterId = req.user!.id;

    const [
      totalPermits,
      draftPermits,
      pendingApprovals,
      approvedPermits,
      activePermits,
      suspendedPermits,
      completedPermits,
      rejectedPermits,
    ] = await Promise.all([
      prisma.permit.count({
        where: { requesterId },
      }),
      prisma.permit.count({
        where: { requesterId, status: "DRAFT" },
      }),
      prisma.permit.count({
        where: { requesterId, status: "PENDING_APPROVAL" },
      }),
      prisma.permit.count({
        where: { requesterId, status: "APPROVED" },
      }),
      prisma.permit.count({
        where: { requesterId, status: "ACTIVE" },
      }),
      prisma.permit.count({
        where: { requesterId, status: "SUSPENDED" },
      }),
      prisma.permit.count({
        where: { requesterId, status: "CLOSED_VERIFIED" },
      }),
      prisma.permit.count({
        where: { requesterId, status: "REJECTED" },
      }),
    ]);

    return res.json({
      message: "Requester dashboard statistics fetched successfully",
      dashboard: {
        totalPermits,
        draftPermits,
        pendingApprovals,
        approvedPermits,
        activePermits,
        suspendedPermits,
        completedPermits,
        rejectedPermits,
      },
    });
  } catch (error) {
    console.error("Requester dashboard error:", error);

    return res.status(500).json({
      message: "Failed to fetch Requester dashboard statistics",
    });
  }
};
