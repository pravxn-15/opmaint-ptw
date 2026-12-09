
import { Response } from "express";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";

export const getSafetyOfficerDashboard = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "SAFETY_OFFICER") {
      return res.status(403).json({
        message: "Only Safety Officers can access this dashboard",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { areaId: true },
    });

    if (!user || !user.areaId) {
      return res.status(400).json({
        message: "No area assigned to this Safety Officer",
      });
    }

    const areaId = user.areaId;

    const [
      totalPermits,
      pendingApprovals,
      approvedPermits,
      activePermits,
      suspendedPermits,
      awaitingVerification,
      verifiedPermits,
      rejectedPermits,
    ] = await Promise.all([
      prisma.permit.count({
        where: { areaId },
      }),
      prisma.approval.count({
        where: {
          approverId: req.user!.id,
          status: "PENDING",
        },
      }),
      prisma.permit.count({
        where: { areaId, status: "APPROVED" },
      }),
      prisma.permit.count({
        where: { areaId, status: "ACTIVE" },
      }),
      prisma.permit.count({
        where: { areaId, status: "SUSPENDED" },
      }),
      prisma.permit.count({
        where: { areaId, status: "CLOSED" },
      }),
      prisma.permit.count({
        where: { areaId, status: "CLOSED_VERIFIED" },
      }),
      prisma.permit.count({
        where: { areaId, status: "REJECTED" },
      }),
    ]);

    return res.json({
      message: "Safety Officer dashboard statistics fetched successfully",
      dashboard: {
        areaId,
        totalPermits,
        pendingApprovals,
        approvedPermits,
        activePermits,
        suspendedPermits,
        awaitingVerification,
        verifiedPermits,
        rejectedPermits,
      },
    });
  } catch (error) {
    console.error("Safety Officer dashboard error:", error);

    return res.status(500).json({
      message: "Failed to fetch Safety Officer dashboard statistics",
    });
  }
};
