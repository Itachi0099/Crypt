import type { Metadata } from "next";
import { DiscoveryExplorer } from "@/components/DiscoveryExplorer";

export const metadata: Metadata = {
  title: "Live discovery and audio analysis · Crypt",
};

export default async function LiveDiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string }>;
}) {
  const { platform } = await searchParams;
  return <DiscoveryExplorer key={platform ?? ""} platformUrl={platform?.slice(0, 700)} />;
}
