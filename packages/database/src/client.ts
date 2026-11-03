import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __crypt_prisma: PrismaClient | undefined;
}

export function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env["NODE_ENV"] === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = globalThis.__crypt_prisma ?? createPrismaClient();

if (process.env["NODE_ENV"] !== "production") {
  globalThis.__crypt_prisma = prisma;
}
