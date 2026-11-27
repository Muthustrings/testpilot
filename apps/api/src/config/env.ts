import "dotenv/config";

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: parseInt(process.env.API_PORT || "3001", 10),
  HOST: process.env.API_HOST || "localhost",
  DATABASE_URL: process.env.DATABASE_URL!,
  REDIS_URL: process.env.REDIS_URL || "redis://localhost:6379",
  JWT_SECRET: process.env.JWT_SECRET || "dev-secret-change-in-production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  STORAGE_TYPE: process.env.STORAGE_TYPE || "local",
  STORAGE_PATH: process.env.STORAGE_PATH || "./uploads",
  MAX_CONCURRENT_WORKERS: parseInt(process.env.MAX_CONCURRENT_WORKERS || "3", 10),
  EXECUTION_TIMEOUT_MS: parseInt(process.env.EXECUTION_TIMEOUT_MS || "300000", 10),
  MAX_UPLOAD_SIZE_MB: parseInt(process.env.MAX_UPLOAD_SIZE_MB || "50", 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
} as const;
