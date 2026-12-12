import { prisma } from "@crypt/database";
import { classifyPlatformUrl } from "@crypt/source-adapters";
import { z } from "zod";
import { archiveEmbedUrl, musicBrainzListeningRecord } from "./discovery-record";
import { vaultShareToken } from "./vault-sharing";

function suggestionUrl(input: string) {
  const service = classifyPlatformUrl(input);
  if (
    (service?.platform === "Bandcamp" || service?.platform === "SoundCloud") &&
    (service.pageKind === "track" || service.pageKind === "release")
  )
    return service.url;

  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || url.port) return;
  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/$/, "");
  if (archiveEmbedUrl(url.href) || musicBrainzListeningRecord(url.href)) return url.href;
}

export const suggestionInput = z.object({
  title: z.string().trim().min(1).max(160),
  url: z
    .string()
    .trim()
    .max(700)
    .url()
    .transform((input, ctx) => {
      const url = suggestionUrl(input);
      if (url) return url;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Use a public Bandcamp, SoundCloud, Internet Archive, or MusicBrainz track or release link.",
      });
      return z.NEVER;
    }),
  note: z.string().trim().max(280).optional(),
});

export async function submitVaultSuggestion(token: string, input: z.infer<typeof suggestionInput>) {
  if (!vaultShareToken.test(token)) return "missing";
  return prisma.$transaction(async (db) => {
    const [collection] = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "VaultCollection"
      WHERE "shareToken" = ${token} AND "dataOrigin" = 'real'
      FOR UPDATE
    `;
    if (!collection) return "missing";
    const collectionId = collection.id;
    const [duplicate, pending] = await Promise.all([
      db.vaultSuggestion.findUnique({
        where: { collectionId_url: { collectionId, url: input.url } },
        select: { id: true },
      }),
      db.vaultSuggestion.count({ where: { collectionId, status: "pending" } }),
    ]);
    if (duplicate) return "duplicate";
    if (pending >= 30) return "full";
    await db.vaultSuggestion.create({
      data: { collectionId, title: input.title, url: input.url, note: input.note || null },
    });
    return "submitted";
  });
}

export async function reviewVaultSuggestion(
  ownerId: string,
  id: string,
  decision: "approved" | "declined"
) {
  return prisma.$transaction(async (db) => {
    const suggestion = await db.vaultSuggestion.findFirst({
      where: { id, collection: { ownerId, dataOrigin: "real" } },
      select: { collectionId: true },
    });
    if (!suggestion) return "missing";
    const changed = await db.vaultSuggestion.updateMany({
      where: { id, status: "pending" },
      data: { status: decision, reviewedAt: new Date() },
    });
    if (!changed.count) {
      const current = await db.vaultSuggestion.findUnique({
        where: { id },
        select: { status: true },
      });
      return current?.status === decision ? "reviewed" : "conflict";
    }
    if (decision === "approved")
      await db.vaultItem.create({
        data: { collectionId: suggestion.collectionId, dataOrigin: "real", suggestionId: id },
      });
    return "reviewed";
  });
}
