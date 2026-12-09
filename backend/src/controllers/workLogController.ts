
import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import prisma from "../config/db";

// ADD WORK LOG
export const addWorkLog = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const permitId = String(req.params.id);
    const description = req.body?.description;

if (typeof description !== "string" || !description.trim()) {
  return res.status(400).json({
    message: "Work description is required. Send JSON in the request body.",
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

    if (permit.status !== "ACTIVE") {
      return res.status(400).json({
        message: "Work logs can only be added to active permits",
      });
    }

    const user = req.user!;

    if (user.role !== "ADMIN") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { areaId: true },
      });

      const hasAreaAccess =
        dbUser?.areaId === permit.areaId;

      const isRequester =
        permit.requesterId === user.id;

      if (!hasAreaAccess && !isRequester) {
        return res.status(403).json({
          message: "You cannot add work logs to this permit",
        });
      }
    }

    const workLog = await prisma.workLog.create({
      data: {
        permitId,
        userId: user.id,
        description: description.trim(),
      },
    });

    return res.status(201).json({
      message: "Work log added successfully",
      workLog,
    });
  } catch (error) {
console.error("Add work log error:", error);

    return res.status(500).json({
      message: "Failed to add work log",
    });
  }
};
