import { demoClaims } from "@crypt/source-adapters";
import { notFound } from "next/navigation";
import { DemoBadge } from "@/components/DemoBadge";

export default async function EvidencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const claim = demoClaims.find((entry) => entry.id === id);
  if (!claim) notFound();
  return (
    <article className="panel mx-auto max-w-2xl space-y-5">
      <DemoBadge />
      <h1 className="text-3xl font-semibold">Demo catalog evidence</h1>
      <p className="text-zinc-400">
        Fictional source record · {claim.evidenceType} · {claim.confidence}% confidence
      </p>
      <blockquote className="border-l-2 border-emerald-500 pl-4 text-lg">
        {claim.snippet}
      </blockquote>
    </article>
  );
}
