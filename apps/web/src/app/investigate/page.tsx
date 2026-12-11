import { InvestigationPanel } from "@/components/InvestigationPanel";

export default async function InvestigatePage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string; run?: string }>;
}) {
  const { seed, run } = await searchParams;
  return <InvestigationPanel key={run ?? seed ?? "new"} seedId={seed} runId={run} />;
}
