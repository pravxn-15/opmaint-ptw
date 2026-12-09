
import { Response } from "express";
import prisma from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";

// GET ALL USERS (ADMIN ONLY)
export const getAllUsers = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "ADMIN") {
      return res.status(403).json({
        message: "Only Admin can view all users",
      });
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        areaId: true,
        isActive: true,
        createdAt: true,
        area: {
          select: {
            id: true,
            name: true,
            plant: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      message: "Users fetched successfully",
      totalUsers: users.length,
      users,
    });
  } catch (error) {
    console.error("Get all users error:", error);

    return res.status(500).json({
      message: "Failed to fetch users",
    });
  }
};



export const createUser = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "ADMIN") {
      return res.status(403).json({
        message: "Only Admin can create users",
      });
    }

    const { name, email, password, role, areaId } = req.body;

    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "Name, email, password and role are required",
      });
    }

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid input format",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = name.trim();

    if (!normalizedName || !normalizedEmail) {
      return res.status(400).json({
        message: "Name and email cannot be empty",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Invalid email address",
      });
    }

    if (!Object.values(UserRole).includes(role as UserRole)) {
      return res.status(400).json({
        message: "Invalid user role",
      });
    }

    // Area assignment validation
    if (
      (role === "AREA_OWNER" || role === "SAFETY_OFFICER") &&
      !areaId
    ) {
      return res.status(400).json({
        message: "Area assignment is required for this role",
      });
    }

    if (role === "ADMIN" && areaId) {
      return res.status(400).json({
        message: "Admin users cannot be assigned to an area",
      });
    }

    if (areaId) {
      const area = await prisma.area.findUnique({
        where: { id: areaId },
      });

      if (!area) {
        return res.status(404).json({
          message: "Assigned area not found",
        });
      }
    }

    // Check duplicate email
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const user = await prisma.user.create({
      data: {
        name: normalizedName,
        email: normalizedEmail,
        passwordHash,
        role: role as UserRole,
        areaId: areaId || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        areaId: true,
        isActive: true,
        createdAt: true,
      },
    });

    return res.status(201).json({
      message: "User created successfully",
      user,
    });
  } catch (error) {
    console.error("Create user error:", error);

    return res.status(500).json({
      message: "Failed to create user",
    });
  }
};
// UPDATE USER (ADMIN ONLY)
export const updateUser = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "ADMIN") {
      return res.status(403).json({
        message: "Only Admin can update users",
      });
    }

    const userId = String(req.params.id);
    const { name, email, role, areaId } = req.body;

    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (
      name === undefined &&
      email === undefined &&
      role === undefined &&
      areaId === undefined
    ) {
      return res.status(400).json({
        message: "Provide at least one field to update",
      });
    }

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          message: "Invalid name",
        });
      }
    }

    let normalizedEmail: string | undefined;

    if (email !== undefined) {
      if (
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        return res.status(400).json({
          message: "Invalid email address",
        });
      }

      normalizedEmail = email.trim().toLowerCase();

      const duplicateEmail = await prisma.user.findFirst({
        where: {
          email: normalizedEmail,
          NOT: { id: userId },
        },
      });

      if (duplicateEmail) {
        return res.status(409).json({
          message: "Email already registered",
        });
      }
    }

    const updatedRole = role ?? existingUser.role;

    if (
      role !== undefined &&
      !Object.values(UserRole).includes(role as UserRole)
    ) {
      return res.status(400).json({
        message: "Invalid user role",
      });
    }

    const updatedAreaId =
      areaId !== undefined ? areaId || null : existingUser.areaId;

    if (
      (updatedRole === "AREA_OWNER" ||
        updatedRole === "SAFETY_OFFICER") &&
      !updatedAreaId
    ) {
      return res.status(400).json({
        message: "Area assignment is required for this role",
      });
    }

    if (updatedRole === "ADMIN" && updatedAreaId) {
      return res.status(400).json({
        message: "Admin users cannot be assigned to an area",
      });
    }

    if (updatedAreaId) {
      const area = await prisma.area.findUnique({
        where: { id: updatedAreaId },
      });

      if (!area) {
        return res.status(404).json({
          message: "Assigned area not found",
        });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(normalizedEmail !== undefined && {
          email: normalizedEmail,
        }),
        ...(role !== undefined && {
          role: updatedRole,
        }),
        ...(areaId !== undefined || role !== undefined
          ? { areaId: updatedAreaId }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        areaId: true,
        isActive: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      message: "User updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update user error:", error);

    return res.status(500).json({
      message: "Failed to update user",
    });
  }
};

// ACTIVATE / DEACTIVATE USER (ADMIN ONLY)
export const updateUserStatus = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (req.user!.role !== "ADMIN") {
      return res.status(403).json({
        message: "Only Admin can change user status",
      });
    }

    const userId = String(req.params.id);
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        message: "isActive must be true or false",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (existingUser.id === req.user!.id) {
      return res.status(400).json({
        message: "Admin cannot deactivate their own account",
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        areaId: true,
        isActive: true,
      },
    });

    return res.status(200).json({
      message: isActive
        ? "User activated successfully"
        : "User deactivated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update user status error:", error);

    return res.status(500).json({
      message: "Failed to update user status",
    });
  }
};