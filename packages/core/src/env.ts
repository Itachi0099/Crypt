import { z } from "zod";

export const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .url()
    .default("postgresql://crypt_user:crypt_password@localhost:5432/crypt_dev?schema=public"),
  REDIS_URL: z.string().url().default("redis://localhost:6379"),
  RESEARCH_RUNNER_MODE: z.enum(["in_process", "bullmq"]).default("in_process"),
  APP_SECRET: z.string().min(16).default("crypt_super_secret_dev_key_min_32_chars_long"),
  PORT: z.coerce.number().int().positive().default(3000),
});

export type Env = z.infer<typeof EnvSchema>;

let cachedEnv: Env | null = null;

export function getEnv(raw: Record<string, string | undefined> = process.env): Env {
  if (cachedEnv && raw === process.env) {
    return cachedEnv;
  }
  const result = EnvSchema.safeParse(raw);
  if (!result.success) {
    const errorDetails = result.error.issues
      .map((issue) => `[${issue.path.join(".")}] ${issue.message}`)
      .join(", ");
    throw new Error(`Invalid environment configuration: ${errorDetails}`);
  }
  if (raw === process.env) {
    cachedEnv = result.data;
  }
  return result.data;
}
