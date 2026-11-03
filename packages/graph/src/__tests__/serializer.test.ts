import { describe, expect, it } from "vitest";
import {
  createEdgeElement,
  createNodeElement,
  formatAccessibleRelationshipTable,
} from "../serializer.js";

describe("Graph Serializer & Accessible Table", () => {
  it("serializes cytoscape nodes and edges", () => {
    const nodeA = createNodeElement({
      id: "artist-1",
      label: "⣾⣽⣻⢿",
      type: "Artist",
      dataOrigin: "demo",
    });

    const nodeB = createNodeElement({
      id: "label-1",
      label: "VOID RECS",
      type: "Label",
      dataOrigin: "demo",
    });

    const edge = createEdgeElement({
      id: "rel-1",
      source: "artist-1",
      target: "label-1",
      relationshipType: "RELEASED_ON",
      assertionStatus: "verified",
      confidence: 100,
      dataOrigin: "demo",
      evidenceCount: 2,
    });

    expect(nodeA.group).toBe("nodes");
    expect(edge.group).toBe("edges");

    const tableRows = formatAccessibleRelationshipTable([nodeA, nodeB, edge]);
    expect(tableRows).toHaveLength(1);
    expect(tableRows[0]?.fromName).toBe("⣾⣽⣻⢿");
    expect(tableRows[0]?.toName).toBe("VOID RECS");
    expect(tableRows[0]?.assertionStatus).toBe("verified");
    expect(tableRows[0]?.evidenceCount).toBe(2);
  });
});
