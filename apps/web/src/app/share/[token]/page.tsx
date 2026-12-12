import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { demoEntities } from "@crypt/source-adapters";
import { DemoBadge } from "@/components/DemoBadge";
import { PublicCatalogListening } from "@/components/DiscoveryListening";
import { VaultDiscoveryCard } from "@/components/VaultDiscoveryCard";
import { VaultGraph } from "@/components/VaultGraph";
import { VaultSuggestedTrack } from "@/components/VaultSuggestedTrack";
import { VaultSuggestionForm } from "@/components/VaultSuggestionForm";
import { evidenceHref } from "@/lib/evidence-link";
import { publicCatalogUrl } from "@/lib/public-catalog-url";
import { getSharedVault } from "@/lib/vault-sharing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Shared collection · Crypt",
  robots: { index: false, follow: false },
};

export default async function SharedCollectionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const collection = await getSharedVault(token);
  if (!collection) notFound();

  return (
    <div className="space-y-6">
      <header className="catalog-page-heading space-y-2">
        <p className="studio-label">Shared vault collection</p>
        <h1 className="page-title">
          <bdi>{collection.title}</bdi>
        </h1>
        {collection.dataOrigin === "demo" && <DemoBadge />}
      </header>
      {!collection.items.length && <p className="panel muted">This collection is empty.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {collection.items.map(({ id, finding, graphSnapshot, discoverySnapshot, suggestion }) => {
          if (suggestion) return <VaultSuggestedTrack key={id} suggestion={suggestion} />;
          if (discoverySnapshot)
            return <VaultDiscoveryCard key={id} snapshot={discoverySnapshot} />;
          if (graphSnapshot) return <VaultGraph key={id} snapshot={graphSnapshot} />;
          if (!finding) return null;
          const relationship = finding.relationship;
          const record = relationship?.toCatalogNode;
          const name =
            record?.name ??
            demoEntities.find(({ id }) => id === finding.discoveredEntityId)?.name ??
            "Saved finding";
          const url = publicCatalogUrl(record?.sourceUrl);
          return (
            <article className="panel evidence space-y-3" key={id}>
              <h2 className="section-title">
                <bdi>{name}</bdi>
              </h2>
              <p dir="auto">{finding.summaryText}</p>
              {relationship && (
                <p className="muted text-xs">
                  {relationship.assertionStatus} · {relationship.confidence}% confidence
                </p>
              )}
              {url && <PublicCatalogListening key={url} url={url} name={name} />}
              <div className="highlight-actions">
                {url && (
                  <a className="inline-action" href={url} target="_blank" rel="noreferrer">
                    Open source record
                  </a>
                )}
              </div>
              {relationship?.relationshipEvidence.map(({ evidence }) => {
                const href =
                  evidence.dataOrigin === "demo"
                    ? evidenceHref(evidence)
                    : publicCatalogUrl(evidence.sourceUri);
                return (
                  <div key={evidence.id} className="text-sm">
                    {evidence.rawSnippet !== finding.summaryText && (
                      <p dir="auto">{evidence.rawSnippet}</p>
                    )}
                    {href && (
                      <a className="inline-action" href={href} target="_blank" rel="noreferrer">
                        {evidence.source.name}
                      </a>
                    )}
                  </div>
                );
              })}
            </article>
          );
        })}
      </div>
      {collection.dataOrigin === "real" && <VaultSuggestionForm token={token} />}
    </div>
  );
}
