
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
  "http://localhost:5174",
  "https://opmaint-ptw-eight.vercel.app",
];
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked: ${origin}`));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    message: "Opmaint PTW API is running",
  });
});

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

app.use("/api/auth", authRoutes);
app.use("/api/permits", permitRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/admin/users", adminUserRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
