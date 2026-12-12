import { demoEntities } from "@crypt/source-adapters";
import Link from "next/link";
import { Archive } from "lucide-react";
import { browserOwner } from "@/lib/browser-owner";
import { getVault } from "@/lib/vault";
import { AudioHighlight } from "@/components/AudioHighlight";
import { SavedDiscoveryListening } from "@/components/DiscoveryListening";
import { discoveryRecord } from "@/lib/discovery-record";
import { DemoBadge } from "@/components/DemoBadge";
import { evidenceHref } from "@/lib/evidence-link";
import { ScoreBreakdown } from "@/components/ScoreBreakdown";
import { VaultActions } from "@/components/VaultActions";
import { VaultGraph } from "@/components/VaultGraph";

export default async function VaultPage() {
  const owner = await browserOwner();
  const collections = owner ? await getVault(owner) : [];

  return (
    <div className="space-y-6">
      <header className="catalog-page-heading flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="studio-label">
            <Archive size={15} aria-hidden="true" /> Saved discoveries
          </p>
          <h1 className="page-title">Discovery vault</h1>
        </div>
        <VaultActions action="create" />
      </header>
      {!collections.length && (
        <div className="panel space-y-4">
          <p className="muted">
            Save a find from Live Discovery or the graph to keep it with its evidence.
          </p>
          <Link className="button" href="/discover">
            Open Live Discovery
          </Link>
        </div>
      )}
      {collections.map((collection) => (
        <section
          className="panel vault-collection space-y-4"
          key={collection.id}
          id={collection.id}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="section-title">{collection.title}</h2>
              <DemoBadge origin={collection.dataOrigin} />
            </div>
            <VaultActions action="rename" id={collection.id} title={collection.title} />
          </div>
          {!collection.items.length && <p className="muted">This collection is empty.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {collection.items.map(({ id, finding, graphSnapshot, discoverySnapshot }) => {
              if (discoverySnapshot) {
                const parsed = discoveryRecord.safeParse(discoverySnapshot);
                if (!parsed.success) return null;
                const find = parsed.data;
                return (
                  <article className="evidence space-y-3" key={id}>
                    <h3 className="text-lg font-semibold">
                      <bdi>{find.name}</bdi>
                    </h3>
                    <p className="studio-label">{find.basis}</p>
                    <p className="muted text-sm" dir="auto">
                      {find.why}
                    </p>
                    <SavedDiscoveryListening find={find} />
                    <div className="flex flex-wrap items-center gap-3">
                      <a className="inline-action" href={find.url} target="_blank" rel="noopener">
                        Open find
                      </a>
                      <a
                        className="inline-action"
                        href={find.evidence.url}
                        target="_blank"
                        rel="noopener"
                      >
                        View evidence
                      </a>
                      <VaultActions action="remove" id={id} />
                    </div>
                  </article>
                );
              }
              if (graphSnapshot) return <VaultGraph key={id} id={id} snapshot={graphSnapshot} />;
              if (!finding) return null;
              const name =
                finding.relationship?.toCatalogNode?.name ??
                demoEntities.find(({ id }) => id === finding.discoveredEntityId)?.name;
              return (
                <article className="evidence space-y-3" key={id}>
                  <h3 className="text-lg font-semibold">
                    <bdi>{name ?? "Saved finding"}</bdi>
                  </h3>
                  <p className="text-sm text-zinc-300">{finding.summaryText}</p>
                  {finding.relationship?.toCatalogNode && (
                    <AudioHighlight
                      runId={finding.investigationId}
                      record={finding.relationship.toCatalogNode}
                    />
                  )}
                  <ScoreBreakdown score={finding} />
                  {finding.similarityBasis === "discogs" && (
                    <ul className="space-y-2 text-sm">
                      {finding.relationship?.relationshipEvidence.map(({ evidence }) => (
                        <li key={evidence.id}>
                          {evidence.rawSnippet !== finding.summaryText && (
                            <p>{evidence.rawSnippet}</p>
                          )}
                          <p className="muted">
                            Observed{" "}
                            <time dateTime={evidence.observedAt.toISOString()}>
                              {evidence.observedAt.toISOString().slice(0, 10)}
                            </time>
                          </p>
                          <Link className="inline-action" href={evidenceHref(evidence)}>
                            {evidence.source.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    {finding.similarityBasis !== "discogs" &&
                      finding.relationship?.relationshipEvidence.map(({ evidence }) => (
                        <Link
                          key={evidence.id}
                          className="inline-action"
                          href={evidenceHref(evidence)}
                        >
                          {evidence.source.name}
                        </Link>
                      ))}
                    <Link className="inline-action" href={`/graph?run=${finding.investigationId}`}>
                      View original investigation
                    </Link>
                    <VaultActions action="remove" id={id} />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
