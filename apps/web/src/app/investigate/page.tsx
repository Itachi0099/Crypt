import Link from "next/link";
import { DiscoveryExplorer } from "@/components/DiscoveryExplorer";
import { InvestigationPanel } from "@/components/InvestigationPanel";

export default async function InvestigatePage({
  searchParams,
}: {
  searchParams: Promise<{ seed?: string; run?: string; mode?: string }>;
}) {
  const { seed, run, mode } = await searchParams;
  if (seed || run || mode === "demo")
    return <InvestigationPanel key={run ?? seed ?? "demo"} seedId={seed} runId={run} />;

  return (
    <DiscoveryExplorer
      investigation
      headerAction={
        <Link className="button" href="/investigate?mode=demo">
          Try a demo run
        </Link>
      }
    />
  );
}
