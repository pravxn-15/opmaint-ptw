
import { Response } from "express";
import { ApprovalStatus, PermitStatus, Prisma } from "@prisma/client";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";

const decideApproval = async (
  req: AuthRequest,
  res: Response,
  decision: ApprovalStatus
) => {
  try {
    const permitId = String(req.params.id);
    const userId = req.user!.id;
    const role = req.user!.role;
    const comment =
      typeof req.body?.comment === "string"
        ? req.body.comment.trim()
        : "";

    if (!["AREA_OWNER", "SAFETY_OFFICER"].includes(role)) {
      return res.status(403).json({
        message: "Only assigned approvers can decide this permit",
      });
    }

    if (decision === "REJECTED" && !comment) {
      return res.status(400).json({
        message: "A rejection comment is required",
      });
    }

    const result = await prisma.$transaction(
      async (tx) => {
      const permit = await tx.permit.findUnique({
        where: { id: permitId },
      });

      if (!permit) {
        return { error: "NOT_FOUND" as const };
      }

      if (permit.status !== "PENDING_APPROVAL") {
        return { error: "NOT_PENDING" as const };
      }

      const approver = await tx.user.findUnique({
        where: { id: userId },
        select: {
          role: true,
          areaId: true,
          isActive: true,
        },
      });

      if (
        !approver ||
        !approver.isActive ||
        approver.role !== role ||
        approver.areaId !== permit.areaId
      ) {
        return { error: "FORBIDDEN" as const };
      }

      const approval = await tx.approval.findUnique({
        where: {
          permitId_approverId: {
            permitId,
            approverId: userId,
          },
        },
      });

      if (!approval) {
        return { error: "NOT_ASSIGNED" as const };
      }

      if (approval.status !== "PENDING") {
        return { error: "ALREADY_DECIDED" as const };
      }

      const updated = await tx.approval.updateMany({
        where: {
          id: approval.id,
          status: "PENDING",
        },
        data: {
          status: decision,
          comment: comment || null,
          decidedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        return { error: "ALREADY_DECIDED" as const };
      }

      const approvals = await tx.approval.findMany({
        where: { permitId },
      });

      const rejected = approvals.some(
        (item) => item.status === "REJECTED"
      );

      const allApproved =
        approvals.length === 2 &&
        approvals.every((item) => item.status === "APPROVED");

      const newStatus: PermitStatus = rejected
        ? "REJECTED"
        : allApproved
          ? "APPROVED"
          : "PENDING_APPROVAL";

      if (newStatus !== permit.status) {
        await tx.permit.update({
          where: { id: permitId },
          data: { status: newStatus },
        });
      }

      await tx.auditLog.create({
        data: {
          permitId,
          actorId: userId,
          action: decision,
          field: "approval",
          fromValue: "PENDING",
          toValue: decision,
          comment: comment || null,
        },
      });

      const updatedPermit = await tx.permit.findUniqueOrThrow({
        where: { id: permitId },
        include: {
          approvals: true,
          auditLogs: true,
        },
      });

            return {
        error: null,
        permit: updatedPermit,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );

    if (result.error === "NOT_FOUND") {
      return res.status(404).json({ message: "Permit not found" });
    }

    if (result.error === "NOT_PENDING") {
      return res.status(400).json({
        message: "Permit is not pending approval",
      });
    }

    if (result.error === "FORBIDDEN") {
      return res.status(403).json({
        message: "You are not authorized for this permit",
      });
    }

    if (result.error === "NOT_ASSIGNED") {
      return res.status(403).json({
        message: "You are not assigned to approve this permit",
      });
    }

    if (result.error === "ALREADY_DECIDED") {
      return res.status(400).json({
        message: "You have already submitted your decision",
      });
    }

    return res.json({
      message:
        decision === "APPROVED"
          ? "Permit approval recorded successfully"
          : "Permit rejected successfully",
      permit: result.permit,
    });
  } catch (error) {
    console.error("Approval decision error:", error);

    return res.status(500).json({
      message: "Failed to process approval decision",
    });
  }
};

export const approvePermit = (
  req: AuthRequest,
  res: Response
) => decideApproval(req, res, "APPROVED");

export const rejectPermit = (
  req: AuthRequest,
  res: Response
) => decideApproval(req, res, "REJECTED");
