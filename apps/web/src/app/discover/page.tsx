import type { Metadata } from "next";
import { DiscoveryExplorer } from "@/components/DiscoveryExplorer";
import { configuredPlatformSearch } from "@/lib/platform-provider";
import { normalizeTasteSeed } from "@/lib/taste-map";
import "./discover.css";

export const metadata: Metadata = {
  title: "Live discovery and audio analysis · Crypt",
};

export default async function LiveDiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string | string[]; artist?: string | string[] }>;
}) {
  const { platform, artist } = await searchParams;
  const platformUrl = typeof platform === "string" ? platform.slice(0, 700) : undefined;
  const initialArtist = typeof artist === "string" ? normalizeTasteSeed(artist) : "";
  return (
    <DiscoveryExplorer
      key={JSON.stringify([platformUrl, initialArtist])}
      platformUrl={platformUrl}
      initialArtist={initialArtist}
      discogsSearch={configuredPlatformSearch().discogs}
    />
  );
}
