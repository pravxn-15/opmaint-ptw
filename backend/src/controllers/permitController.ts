
import { Response } from "express";
import { Prisma, PermitType } from "@prisma/client";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";

const validPermitTypes = [
  "HOT_WORK",
  "CONFINED_SPACE_ENTRY",
  "WORKING_AT_HEIGHT",
  "ELECTRICAL_ISOLATION_LOTO",
];

const canAccessPermit = async (
  user: { id: string; role: string },
  permit: { requesterId: string; areaId: string }
): Promise<boolean> => {
  if (user.role === "ADMIN") return true;

  if (user.role === "REQUESTER") {
    return permit.requesterId === user.id;
  }

  if (user.role === "AREA_OWNER" || user.role === "SAFETY_OFFICER") {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { areaId: true },
    });

    return !!dbUser?.areaId && dbUser.areaId === permit.areaId;
  }

  return false;
};

// CREATE PERMIT
export const createPermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const {
      permitType,
      contractorTeam,
      workDescription,
      plantId,
      areaId,
      equipmentId,
      plannedStart,
      plannedEnd,
      hazards,
      ppe,
      precautions,
      details,
    } = req.body;

    if (
      !permitType ||
      !contractorTeam ||
      !workDescription ||
      !plantId ||
      !areaId ||
      !equipmentId ||
      !plannedStart ||
      !plannedEnd
    ) {
      return res.status(400).json({
        message: "All required permit fields must be provided",
      });
    }

    if (!validPermitTypes.includes(permitType)) {
      return res.status(400).json({
        message: "Invalid permit type",
      });
    }

    if (
      !Array.isArray(hazards) ||
      !hazards.every((item) => typeof item === "string") ||
      !Array.isArray(ppe) ||
      !ppe.every((item) => typeof item === "string")
    ) {
      return res.status(400).json({
        message: "Hazards and PPE must be arrays of strings",
      });
    }

    const start = new Date(plannedStart);
    const end = new Date(plannedEnd);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        message: "Invalid planned start or end date",
      });
    }

    const area = await prisma.area.findUnique({
      where: { id: areaId },
    });

    const equipment = await prisma.equipment.findUnique({
      where: { id: equipmentId },
    });

    if (
      !area ||
      !equipment ||
      area.plantId !== plantId ||
      equipment.areaId !== areaId
    ) {
      return res.status(400).json({
        message: "Invalid plant, area or equipment combination",
      });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { areaId: true },
    });

    if (
      req.user!.role === "REQUESTER" &&
      dbUser?.areaId &&
      dbUser.areaId !== areaId
    ) {
      return res.status(403).json({
        message: "You cannot create permits outside your assigned area",
      });
    }

    const permit = await prisma.permit.create({
      data: {
        permitNumber: `PTW-${Date.now()}`,
        permitType: permitType as PermitType,
        requesterId: req.user!.id,
        contractorTeam,
        workDescription,
        plantId,
        areaId,
        equipmentId,
        plannedStart: start,
        plannedEnd: end,
        hazards,
        ppe,
        precautions: (precautions ?? {}) as Prisma.InputJsonValue,
        details: (details ?? {}) as Prisma.InputJsonValue,
      },
    });

    return res.status(201).json({
      message: "Permit created successfully",
      permit,
    });
  } catch (error) {
    console.error("Create permit error:", error);

    return res.status(500).json({
      message: "Failed to create permit",
    });
  }
};

// LIST PERMITS
export const getPermits = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const where: Prisma.PermitWhereInput = {};

    if (req.user!.role === "REQUESTER") {
      where.requesterId = req.user!.id;
    } else if (
      req.user!.role === "AREA_OWNER" ||
      req.user!.role === "SAFETY_OFFICER"
    ) {
      const dbUser = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { areaId: true },
      });

      if (!dbUser?.areaId) {
        return res.json({ permits: [] });
      }

      where.areaId = dbUser.areaId;
    } else if (req.user!.role !== "ADMIN") {
      return res.status(403).json({
        message: "Insufficient permissions",
      });
    }

    const permits = await prisma.permit.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ permits });
  } catch (error) {
    console.error("Get permits error:", error);

    return res.status(500).json({
      message: "Failed to fetch permits",
    });
  }
};

// GET SINGLE PERMIT
export const getPermitById = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permit = await prisma.permit.findUnique({
      where: { id: String(req.params.id) },
      include: {
        approvals: true,
        workLogs: true,
        auditLogs: true,
      },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    const allowed = await canAccessPermit(req.user!, permit);

    if (!allowed) {
      return res.status(403).json({
        message: "Insufficient permissions",
      });
    }

    return res.json({ permit });
  } catch (error) {
    console.error("Get permit error:", error);

    return res.status(500).json({
      message: "Failed to fetch permit",
    });
  }
};

// SUBMIT PERMIT FOR APPROVAL
export const submitPermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permit = await prisma.permit.findUnique({
     where: { id: String(req.params.id) },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    if (
      req.user!.role !== "ADMIN" &&
      (req.user!.role !== "REQUESTER" ||
        permit.requesterId !== req.user!.id)
    ) {
      return res.status(403).json({
        message: "You cannot submit this permit",
      });
    }

    if (permit.status !== "DRAFT") {
      return res.status(400).json({
        message: "Only draft permits can be submitted",
      });
    }

    const approvers = await prisma.user.findMany({
      where: {
        areaId: permit.areaId,
        role: { in: ["AREA_OWNER", "SAFETY_OFFICER"] },
        isActive: true,
        id: { not: permit.requesterId },
      },
      select: { id: true, role: true },
    });

    const assignedRoles = new Set(approvers.map((approver) => approver.role));
    const missingRoles = (["AREA_OWNER", "SAFETY_OFFICER"] as const).filter(
      (role) => !assignedRoles.has(role)
    );

    if (missingRoles.length > 0) {
      return res.status(400).json({
        message: `Cannot submit permit: no active ${missingRoles.join(
          " and "
        )} assigned to this area (and different from the requester)`,
      });
    }

    const updatedPermit = await prisma.$transaction(async (tx) => {
      const submission = await tx.permit.updateMany({
        where: { id: permit.id, status: "DRAFT" },
        data: { status: "PENDING_APPROVAL" },
      });

      if (submission.count !== 1) {
        throw new Error("PERMIT_ALREADY_SUBMITTED");
      }

      await tx.approval.createMany({
        data: approvers.map(({ id }) => ({
          permitId: permit.id,
          approverId: id,
          status: "PENDING" as const,
        })),
        skipDuplicates: true,
      });

      return tx.permit.findUniqueOrThrow({ where: { id: permit.id } });
    });
    return res.json({
      message: "Permit submitted successfully",
      permit: updatedPermit,
    });
  } catch (error) {
    console.error("Submit permit error:", error);
    if (error instanceof Error && error.message === "PERMIT_ALREADY_SUBMITTED") {
      return res.status(400).json({
        message: "Only draft permits can be submitted",
      });
    }

    return res.status(500).json({
      message: "Failed to submit permit",
    });
  }
};

// ACTIVATE APPROVED PERMIT
export const activatePermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const user = req.user!;

    if (!["ADMIN", "AREA_OWNER"].includes(user.role)) {
      return res.status(403).json({
        message: "Only Admin or Area Owner can activate permits",
      });
    }

    const permit = await prisma.permit.findUnique({
      where: { id: permitId },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    if (user.role === "AREA_OWNER") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { areaId: true },
      });

      if (!dbUser?.areaId || dbUser.areaId !== permit.areaId) {
        return res.status(403).json({
          message: "You cannot activate permits outside your assigned area",
        });
      }
    }

    if (permit.status !== "APPROVED") {
      return res.status(400).json({
        message: "Only approved permits can be activated",
      });
    }

    const activatedPermit = await prisma.$transaction(async (tx) => {
      const updated = await tx.permit.updateMany({
        where: {
          id: permitId,
          status: "APPROVED",
        },
        data: {
          status: "ACTIVE",
        },
      });

      if (updated.count !== 1) {
        throw new Error("PERMIT_STATUS_CHANGED");
      }

      await tx.auditLog.create({
        data: {
          permitId,
          actorId: user.id,
          action: "ACTIVATED",
          field: "status",
          fromValue: "APPROVED",
          toValue: "ACTIVE",
        },
      });

      return tx.permit.findUniqueOrThrow({
        where: { id: permitId },
      });
    }, {
      maxWait: 10000,
      timeout: 15000,
    });

    return res.json({
      message: "Permit activated successfully",
      permit: activatedPermit,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PERMIT_STATUS_CHANGED"
    ) {
      return res.status(409).json({
        message: "Permit status changed. Refresh and try again.",
      });
    }

    console.error("Activate permit error:", error);

    return res.status(500).json({
      message: "Failed to activate permit",
    });
  }
};

// SUSPEND ACTIVE PERMIT
export const suspendPermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const { reason } = req.body ?? {};
    const user = req.user!;

    if (
      typeof reason !== "string" ||
      !reason.trim()
    ) {
      return res.status(400).json({
        message: "Suspension reason is required",
      });
    }

    if (!["ADMIN", "AREA_OWNER", "SAFETY_OFFICER"].includes(user.role)) {
      return res.status(403).json({
        message: "You are not authorized to suspend permits",
      });
    }

    const permit = await prisma.permit.findUnique({
      where: { id: permitId },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    if (user.role !== "ADMIN") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { areaId: true },
      });

      if (!dbUser?.areaId || dbUser.areaId !== permit.areaId) {
        return res.status(403).json({
          message: "You cannot suspend permits outside your assigned area",
        });
      }
    }

    if (permit.status !== "ACTIVE") {
      return res.status(400).json({
        message: "Only active permits can be suspended",
      });
    }

    const suspendedPermit = await prisma.$transaction(async (tx) => {
      const updated = await tx.permit.updateMany({
        where: {
          id: permitId,
          status: "ACTIVE",
        },
        data: {
          status: "SUSPENDED",
        },
      });

      if (updated.count !== 1) {
        throw new Error("PERMIT_STATUS_CHANGED");
      }

      await tx.auditLog.create({
        data: {
          permitId,
          actorId: user.id,
          action: "SUSPENDED",
          field: "status",
          fromValue: "ACTIVE",
          toValue: "SUSPENDED",
          comment: reason.trim(),
        },
      });

      return tx.permit.findUniqueOrThrow({
        where: { id: permitId },
      });
    }, {
      maxWait: 10000,
      timeout: 15000,
    });

    return res.json({
      message: "Permit suspended successfully",
      permit: suspendedPermit,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PERMIT_STATUS_CHANGED"
    ) {
      return res.status(409).json({
        message: "Permit status changed. Refresh and try again.",
      });
    }

    console.error("Suspend permit error:", error);

    return res.status(500).json({
      message: "Failed to suspend permit",
    });
  }
};

// RESUME SUSPENDED PERMIT
export const resumePermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const { comment } = req.body ?? {};
    const user = req.user!;

    if (typeof comment !== "string" || !comment.trim()) {
      return res.status(400).json({
        message: "Resume comment is required",
      });
    }

    if (!["ADMIN", "AREA_OWNER", "SAFETY_OFFICER"].includes(user.role)) {
      return res.status(403).json({
        message: "You are not authorized to resume permits",
      });
    }

    const permit = await prisma.permit.findUnique({
      where: { id: permitId },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    if (user.role !== "ADMIN") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { areaId: true },
      });

      if (!dbUser?.areaId || dbUser.areaId !== permit.areaId) {
        return res.status(403).json({
          message: "You cannot resume permits outside your assigned area",
        });
      }
    }

    if (permit.status !== "SUSPENDED") {
      return res.status(400).json({
        message: "Only suspended permits can be resumed",
      });
    }

    const resumedPermit = await prisma.$transaction(async (tx) => {
      const updated = await tx.permit.updateMany({
        where: {
          id: permitId,
          status: "SUSPENDED",
        },
        data: {
          status: "ACTIVE",
        },
      });

      if (updated.count !== 1) {
        throw new Error("PERMIT_STATUS_CHANGED");
      }

      await tx.auditLog.create({
        data: {
          permitId,
          actorId: user.id,
          action: "RESUMED",
          field: "status",
          fromValue: "SUSPENDED",
          toValue: "ACTIVE",
          comment: comment.trim(),
        },
      });

      return tx.permit.findUniqueOrThrow({
        where: { id: permitId },
      });
    }, {
      maxWait: 10000,
      timeout: 15000,
    });

    return res.json({
      message: "Permit resumed successfully",
      permit: resumedPermit,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PERMIT_STATUS_CHANGED"
    ) {
      return res.status(409).json({
        message: "Permit status changed. Refresh and try again.",
      });
    }

    console.error("Resume permit error:", error);

    return res.status(500).json({
      message: "Failed to resume permit",
    });
  }
};

// COMPLETE PERMIT WORK
export const completePermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const { completionNotes } = req.body ?? {};
    const user = req.user!;

    if (
      typeof completionNotes !== "string" ||
      !completionNotes.trim()
    ) {
      return res.status(400).json({
        message: "Completion notes are required",
      });
    }

    if (!["ADMIN", "REQUESTER", "AREA_OWNER"].includes(user.role)) {
      return res.status(403).json({
        message: "You are not authorized to complete this permit",
      });
    }

    const permit = await prisma.permit.findUnique({
      where: { id: permitId },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    if (user.role === "REQUESTER" && permit.requesterId !== user.id) {
      return res.status(403).json({
        message: "You can only complete your own permits",
      });
    }

    if (user.role === "AREA_OWNER") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { areaId: true },
      });

      if (!dbUser?.areaId || dbUser.areaId !== permit.areaId) {
        return res.status(403).json({
          message: "You cannot complete permits outside your assigned area",
        });
      }
    }

    if (permit.status !== "ACTIVE") {
      return res.status(400).json({
        message: "Only active permits can be completed",
      });
    }

    const completedAt = new Date();

    const completedPermit = await prisma.$transaction(async (tx) => {
      const updated = await tx.permit.updateMany({
        where: {
          id: permitId,
          status: "ACTIVE",
        },
        data: {
          status: "CLOSED",
          completionNotes: completionNotes.trim(),
          completedAt,
        },
      });

      if (updated.count !== 1) {
        throw new Error("PERMIT_STATUS_CHANGED");
      }

      await tx.auditLog.create({
        data: {
          permitId,
          actorId: user.id,
          action: "WORK_COMPLETED",
          field: "status",
          fromValue: "ACTIVE",
          toValue: "CLOSED",
          comment: completionNotes.trim(),
        },
      });

      return tx.permit.findUniqueOrThrow({
        where: { id: permitId },
      });
    }, {
      maxWait: 10000,
      timeout: 15000,
    });

    return res.json({
      message: "Work completed successfully. Awaiting safety verification.",
      permit: completedPermit,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PERMIT_STATUS_CHANGED"
    ) {
      return res.status(409).json({
        message: "Permit status changed. Refresh and try again.",
      });
    }

    console.error("Complete permit error:", error);

    return res.status(500).json({
      message: "Failed to complete permit",
    });
  }
};
// VERIFY COMPLETED PERMIT
export const verifyPermit = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const { comment } = req.body ?? {};
    const user = req.user!;

    if (!["ADMIN", "SAFETY_OFFICER"].includes(user.role)) {
      return res.status(403).json({
        message: "Only Admin or Safety Officer can verify permits",
      });
    }

    if (typeof comment !== "string" || !comment.trim()) {
      return res.status(400).json({
        message: "Verification comment is required",
      });
    }

    const permit = await prisma.permit.findUnique({
      where: { id: permitId },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    if (user.role === "SAFETY_OFFICER") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { areaId: true },
      });

      if (!dbUser?.areaId || dbUser.areaId !== permit.areaId) {
        return res.status(403).json({
          message: "You cannot verify permits outside your assigned area",
        });
      }
    }

    if (permit.status !== "CLOSED") {
      return res.status(400).json({
        message: "Only closed permits can be verified",
      });
    }

    const verifiedAt = new Date();

    const verifiedPermit = await prisma.$transaction(async (tx) => {
      const updated = await tx.permit.updateMany({
        where: {
          id: permitId,
          status: "CLOSED",
        },
        data: {
          status: "CLOSED_VERIFIED",
          verifiedAt,
        },
      });

      if (updated.count !== 1) {
        throw new Error("PERMIT_STATUS_CHANGED");
      }

      await tx.auditLog.create({
        data: {
          permitId,
          actorId: user.id,
          action: "PERMIT_VERIFIED",
          field: "status",
          fromValue: "CLOSED",
          toValue: "CLOSED_VERIFIED",
          comment: comment.trim(),
        },
      });

      return tx.permit.findUniqueOrThrow({
        where: { id: permitId },
      });
    }, {
      maxWait: 10000,
      timeout: 15000,
    });

    return res.json({
      message: "Permit verified and closed successfully",
      permit: verifiedPermit,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PERMIT_STATUS_CHANGED"
    ) {
      return res.status(409).json({
        message: "Permit status changed. Refresh and try again.",
      });
    }

    console.error("Verify permit error:", error);

    return res.status(500).json({
      message: "Failed to verify permit",
    });
  }
};

// GET PERMIT AUDIT TRAIL
export const getPermitAuditLogs = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const user = req.user!;

    const permit = await prisma.permit.findUnique({
      where: { id: permitId },
    });

    if (!permit) {
      return res.status(404).json({
        message: "Permit not found",
      });
    }

    const allowed = await canAccessPermit(user, permit);

    if (!allowed) {
      return res.status(403).json({
        message: "Insufficient permissions",
      });
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: { permitId },
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return res.json({
      permitNumber: permit.permitNumber,
      totalLogs: auditLogs.length,
      auditLogs,
    });
  } catch (error) {
    console.error("Get permit audit logs error:", error);

    return res.status(500).json({
      message: "Failed to fetch permit audit trail",
    });
  }
};

