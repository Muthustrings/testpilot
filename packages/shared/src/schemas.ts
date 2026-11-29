import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  organizationName: z
    .string()
    .max(100)
    .optional()
    .transform((val) => (val === "" ? undefined : val)),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const createProjectSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z
    .string()
    .max(500)
    .optional()
    .transform((val) => (val === "" ? undefined : val)),
  baseUrl: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal(""))
    .transform((val) => (val === "" ? undefined : val)),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createTestSuiteSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  fileContent: z.string().optional(),
});

export const createTestRunSchema = z.object({
  suiteId: z.string().uuid(),
  browser: z.string().min(1),
  environmentId: z.string().uuid().optional(),
  config: z
    .object({
      timeout: z.number().int().min(1000).max(600000).optional(),
      retries: z.number().int().min(0).max(5).optional(),
      workers: z.number().int().min(1).max(10).optional(),
      headless: z.boolean().optional(),
      slowMo: z.number().optional(),
    })
    .optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateTestSuiteInput = z.infer<typeof createTestSuiteSchema>;
export type CreateTestRunInput = z.infer<typeof createTestRunSchema>;
