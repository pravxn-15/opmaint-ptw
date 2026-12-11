import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import prisma from "./config/db";
import authRoutes from "./routes/authRoutes";
import permitRoutes from "./routes/permitRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";
import adminUserRoutes from "./routes/adminUserRoutes";

dotenv.config();

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "https://opmaint-ptw-eight.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(express.json());
// Health check
app.get("/", (_req, res) => {
  res.json({
    message: "Opmaint PTW API is running",
  });
});

// Database health check
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "OK",
      database: "Connected",
    });
  } catch {
    res.status(500).json({
      status: "ERROR",
      database: "Disconnected",
    });
  }
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/permits", permitRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/admin/users", adminUserRoutes);

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});