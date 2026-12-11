import { prisma } from "@crypt/database";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requestJson } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";

const reviewSchema = z.object({
  findingId: z.string().uuid(),
  action: z.enum(["confirmed", "rejected", "revoked"]),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ownerId = await browserOwner();
  if (!ownerId) return apiError("Finding not found.", 404);
  const parsed = reviewSchema.safeParse(await requestJson(request));
  if (!parsed.success) return apiError("Invalid alias review.", 400);
  const { id } = await params;
  const finding = await prisma.finding.findFirst({
    where: {
      id: parsed.data.findingId,
      investigationId: id,
      dataOrigin: "demo",
      investigation: { ownerId },
      relationship: { relationshipType: "ALIAS_OF", isRevoked: false },
    },
    select: { relationship: { select: { id: true, confidence: true } } },
  });
  if (!finding?.relationship) return apiError("Alias finding not found.", 404);
  const review = await prisma.relationshipReview.create({
    data: {
      relationshipId: finding.relationship.id,
      reviewerType: "user",
      userId: ownerId,
      action: parsed.data.action,
      confidence: finding.relationship.confidence,
    },
    select: { action: true },
  });
  return NextResponse.json(review, { status: 201 });
}
