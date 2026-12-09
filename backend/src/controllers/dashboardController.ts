import { Response } from "express";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";

// ADMIN DASHBOARD STATISTICS
export const getAdminDashboard = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "ADMIN") {
      return res.status(403).json({
        message: "Only Admin can access this dashboard",
      });
    }

    const [
      totalUsers,
      totalPermits,
      pendingApprovals,
      activePermits,
      suspendedPermits,
      completedPermits,
      rejectedPermits,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.permit.count(),
      prisma.permit.count({
        where: { status: "PENDING_APPROVAL" },
      }),
      prisma.permit.count({
        where: { status: "ACTIVE" },
      }),
      prisma.permit.count({
        where: { status: "SUSPENDED" },
      }),
      prisma.permit.count({
        where: { status: "CLOSED_VERIFIED" },
      }),
      prisma.permit.count({
        where: { status: "REJECTED" },
      }),
    ]);

    return res.json({
      message: "Admin dashboard statistics fetched successfully",
      dashboard: {
        totalUsers,
        totalPermits,
        pendingApprovals,
        activePermits,
        suspendedPermits,
        completedPermits,
        rejectedPermits,
      },
    });
  } catch (error) {
    console.error("Admin dashboard error:", error);

    return res.status(500).json({
      message: "Failed to fetch admin dashboard statistics",
    });
  }
};