
import { Response } from "express";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";

export const getAreaOwnerDashboard = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "AREA_OWNER") {
      return res.status(403).json({
        message: "Only Area Owners can access this dashboard",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { areaId: true },
    });

    if (!user || !user.areaId) {
      return res.status(400).json({
        message: "No area assigned to this Area Owner",
      });
    }

    const areaId = user.areaId;

    const [
      totalPermits,
      pendingApprovals,
      approvedPermits,
      activePermits,
      suspendedPermits,
      completedPermits,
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
        where: { areaId, status: "CLOSED_VERIFIED" },
      }),
      prisma.permit.count({
        where: { areaId, status: "REJECTED" },
      }),
    ]);

    return res.json({
      message: "Area Owner dashboard statistics fetched successfully",
      dashboard: {
        areaId,
        totalPermits,
        pendingApprovals,
        approvedPermits,
        activePermits,
        suspendedPermits,
        completedPermits,
        rejectedPermits,
      },
    });
  } catch (error) {
    console.error("Area Owner dashboard error:", error);

    return res.status(500).json({
      message: "Failed to fetch Area Owner dashboard statistics",
    });
  }
};
