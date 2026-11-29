import express from "express";
import { createServer } from "http";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error.js";
import authRoutes from "./routes/auth.js";
import projectRoutes from "./routes/projects.js";
import dashboardRoutes from "./routes/dashboard.js";
import testSuiteRoutes from "./routes/testSuites.js";
import testRunRoutes from "./routes/testRuns.js";
import reportRoutes from "./routes/reports.js";
import visualTestingRoutes from "./routes/visualTesting.js";
import aiRoutes from "./routes/ai.js";
import { setupRecorderWebSocket } from "./routes/recorder.js";

const app: ReturnType<typeof express> = express();
const server = createServer(app);

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/", limiter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", version: "0.1.0", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", testSuiteRoutes);
app.use("/api/test-runs", testRunRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/visual", visualTestingRoutes);
app.use("/api/ai", aiRoutes);

app.use(errorHandler);

setupRecorderWebSocket(server);

server.listen(env.PORT, () => {
  console.log(`TestPilot API running at http://${env.HOST}:${env.PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

export default app;
