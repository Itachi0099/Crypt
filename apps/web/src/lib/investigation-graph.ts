import {
  createEdgeElement,
  createNodeElement,
  formatAccessibleRelationshipTable,
  type CytoscapeNodeData,
} from "@crypt/graph";
import { demoEntities } from "@crypt/source-adapters";
import type { InvestigationView } from "./investigations";
import { catalogNode } from "./real-catalog";

export function investigationGraph(job: InvestigationView) {
  const ids = new Set([job.targetEntityId]);
  const discovered = new Map<string, CytoscapeNodeData>();
  if (job.dataOrigin === "real") {
    const parsed = catalogNode.shape.kind.safeParse(job.targetEntityType);
    if (parsed.success) {
      discovered.set(job.targetEntityId, {
        id: job.targetEntityId,
        label: job.title,
        type: parsed.data,
        dataOrigin: "real",
        metadata: { seed: true },
      });
    }
  }

  const edges = job.findings.flatMap(({ relationship }) => {
    if (!relationship || relationship.isRevoked) return [];
    const source =
      relationship.fromCatalogNodeId ??
      relationship.fromArtistId ??
      relationship.fromAliasId ??
      relationship.fromReleaseId ??
      relationship.fromLabelId;
    const target =
      relationship.toCatalogNodeId ??
      relationship.toArtistId ??
      relationship.toAliasId ??
      relationship.toReleaseId ??
      relationship.toLabelId;
    if (!source || !target) return [];
    ids.add(source);
    ids.add(target);

    for (const raw of [relationship.fromCatalogNode, relationship.toCatalogNode]) {
      const parsed = catalogNode.safeParse(raw);
      if (!parsed.success) continue;
      const node = parsed.data;
      discovered.set(node.id, {
        id: node.id,
        label: node.name,
        type: node.kind,
        dataOrigin: "real",
        subLabel: node.sourceName,
        metadata: { seed: node.id === job.targetEntityId, ref: node.ref, url: node.sourceUrl },
      });
    }

    return [
      createEdgeElement({
        id: relationship.id,
        source,
        target,
        relationshipType: relationship.relationshipType,
        assertionStatus: relationship.assertionStatus,
        confidence: relationship.confidence,
        dataOrigin: relationship.dataOrigin,
        evidenceCount: relationship.relationshipEvidence.length,
      }),
    ];
  });

  const nodes =
    job.dataOrigin === "real"
      ? [...discovered.values()]
      : demoEntities
          .filter(({ id }) => ids.has(id))
          .map(({ id, name, type }): CytoscapeNodeData => ({
            id,
            label: name,
            type,
            dataOrigin: "demo",
            metadata: { seed: id === job.targetEntityId },
          }));
  const elements = [...nodes.map(createNodeElement), ...edges];
  return { elements, rows: formatAccessibleRelationshipTable(elements) };
}
