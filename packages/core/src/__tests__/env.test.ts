import { describe, expect, it } from "vitest";
import { EnvSchema, getEnv } from "../env.js";

describe("Environment Validation", () => {
  it("validates default development environment values", () => {
    const parsed = getEnv({
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://crypt_user:crypt_password@localhost:5432/crypt_dev",
      REDIS_URL: "redis://localhost:6379",
      RESEARCH_RUNNER_MODE: "in_process",
      APP_SECRET: "crypt_super_secret_dev_key_min_32_chars_long",
      PORT: "3000",
    });

    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.RESEARCH_RUNNER_MODE).toBe("in_process");
    expect(parsed.PORT).toBe(3000);
  });

  it("fails when an invalid database url is provided", () => {
    expect(() =>
      getEnv({
        DATABASE_URL: "not-a-valid-url",
      })
    ).toThrowError(/Invalid environment configuration/);
  });

  it("coerces port string to number", () => {
    const result = EnvSchema.parse({
      PORT: "8080",
    });
    expect(result.PORT).toBe(8080);
  });
});
