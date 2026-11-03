import { describe, expect, it } from "vitest";
import { prisma } from "../client.js";

describe("Database Client Wrapper", () => {
  it("initializes PrismaClient instance", () => {
    expect(prisma).toBeDefined();
    expect(typeof prisma.$connect).toBe("function");
    expect(typeof prisma.$disconnect).toBe("function");
  });
});
