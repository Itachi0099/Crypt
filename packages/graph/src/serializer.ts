import {
  AccessibleRelationshipRow,
  CytoscapeEdgeData,
  CytoscapeElement,
  CytoscapeNodeData,
} from "./types.js";

export function createNodeElement(node: CytoscapeNodeData): CytoscapeElement {
  return {
    group: "nodes",
    data: node,
  };
}

export function createEdgeElement(edge: CytoscapeEdgeData): CytoscapeElement {
  return {
    group: "edges",
    data: edge,
  };
}

export function formatAccessibleRelationshipTable(
  elements: CytoscapeElement[]
): AccessibleRelationshipRow[] {
  const nodeMap = new Map<string, CytoscapeNodeData>();
  const edges: CytoscapeEdgeData[] = [];

  for (const el of elements) {
    if (el.group === "nodes") {
      nodeMap.set(el.data.id, el.data as CytoscapeNodeData);
    } else if (el.group === "edges") {
      edges.push(el.data as CytoscapeEdgeData);
    }
  }

  return edges.map((edge) => {
    const fromNode = nodeMap.get(edge.source);
    const toNode = nodeMap.get(edge.target);

    return {
      relationshipId: edge.id,
      fromName: fromNode ? fromNode.label : edge.source,
      fromType: fromNode ? fromNode.type : "Unknown",
      relationshipType: edge.relationshipType,
      toName: toNode ? toNode.label : edge.target,
      toType: toNode ? toNode.type : "Unknown",
      assertionStatus: edge.assertionStatus,
      confidence: edge.confidence,
      evidenceCount: edge.evidenceCount,
      dataOrigin: edge.dataOrigin,
    };
  });
}
