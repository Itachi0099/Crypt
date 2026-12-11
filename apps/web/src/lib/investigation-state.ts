import type { Prisma } from "@crypt/database";

export async function lockInvestigation(db: Prisma.TransactionClient, id: string) {
  await db.$queryRaw`SELECT id FROM "Investigation" WHERE id = ${id} FOR UPDATE`;
  return db.investigation.findUnique({ where: { id } });
}

export function elapsedActive(job: { activeSince: Date | null; activeMillis: number }) {
  return (
    job.activeMillis + (job.activeSince ? Math.max(0, Date.now() - job.activeSince.getTime()) : 0)
  );
}
