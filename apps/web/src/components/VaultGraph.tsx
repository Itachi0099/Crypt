import Link from "next/link";
import { z } from "zod";
import { VaultActions } from "./VaultActions";
import { PublicCatalogListening } from "./DiscoveryListening";
import { publicCatalogUrl } from "@/lib/public-catalog-url";

const snapshotSchema = z.object({
  title: z.string(),
  investigationId: z.string().uuid(),
  nodes: z.array(z.object({ id: z.string(), name: z.string() })),
  relationships: z.array(
    z.object({
      relationshipId: z.string(),
      fromName: z.string(),
      toName: z.string(),
      relationshipType: z.string(),
      assertionStatus: z.string(),
      confidence: z.number(),
      score: z.number(),
      evidence: z.array(
        z.object({
          id: z.string(),
          source: z.string(),
          snippet: z.string().nullable(),
          href: z.string().optional(),
          observed: z.string().optional(),
        })
      ),
    })
  ),
});

export function VaultGraph({ id, snapshot }: { id?: string; snapshot: unknown }) {
  const result = snapshotSchema.safeParse(snapshot);
  if (!result.success) return null;
  const graph = result.data;
  return (
    <article className="evidence space-y-3 md:col-span-2">
      <h3 className="text-lg font-semibold">
        Graph snapshot · <bdi>{graph.title}</bdi>
      </h3>
      <p className="muted">
        {graph.nodes.length} entities · {graph.relationships.length} relationships
      </p>
      <details className="space-y-3">
        <summary className="cursor-pointer">Inspect saved relationships</summary>
        <ul className="divide-y divide-zinc-800">
          {graph.relationships.map((relationship) => (
            <li key={relationship.relationshipId} className="space-y-2 py-3">
              <p>
                <bdi>{relationship.fromName}</bdi> ·{" "}
                {relationship.relationshipType.toLowerCase().replaceAll("_", " ")} ·{" "}
                <bdi>{relationship.toName}</bdi>
              </p>
              <p className="muted">
                {relationship.assertionStatus} · {relationship.confidence}% confidence
                {!["PLATFORM_LISTING", "POSSIBLE_RELEASE_MATCH"].includes(
                  relationship.relationshipType
                ) && ` · discovery score ${relationship.score.toFixed(1)}`}
              </p>
              {relationship.evidence.map((evidence) => (
                <div key={evidence.id}>
                  <p>{evidence.snippet}</p>
                  {evidence.observed && (
                    <p className="muted text-sm">
                      Observed{" "}
                      <time dateTime={evidence.observed}>{evidence.observed.slice(0, 10)}</time>
                    </p>
                  )}
                  {id || !evidence.href ? (
                    <Link
                      className="inline-action"
                      href={evidence.href ?? `/evidence/${evidence.id}`}
                    >
                      {evidence.source}
                    </Link>
                  ) : (
                    <PublicGraphEvidence url={evidence.href} name={evidence.source} />
                  )}
                </div>
              ))}
            </li>
          ))}
        </ul>
      </details>
      {id && (
        <div className="flex flex-wrap items-center gap-3">
          <Link className="inline-action" href={`/graph?run=${graph.investigationId}`}>
            View original investigation
          </Link>
          <VaultActions action="remove" id={id} />
        </div>
      )}
    </article>
  );
}

function PublicGraphEvidence({ url, name }: { url: string; name: string }) {
  const href = publicCatalogUrl(url);
  if (!href) return null;
  return (
    <div className="space-y-2">
      <a className="inline-action" href={href} target="_blank" rel="noreferrer">
        {name}
      </a>
      <PublicCatalogListening url={href} name={name} />
    </div>
  );
}
