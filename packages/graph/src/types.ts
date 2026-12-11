import { AssertionStatus, DataOrigin } from "@crypt/domain";

export interface CytoscapeNodeData {
  id: string;
  label: string;
  type: "Artist" | "Track" | "Alias" | "Release" | "Label" | "PlatformProfile";
  dataOrigin: DataOrigin;
  subLabel?: string;
  metadata?: Record<string, unknown>;
}

export interface CytoscapeEdgeData {
  id: string;
  source: string;
  target: string;
  relationshipType: string;
  assertionStatus: AssertionStatus;
  confidence: number;
  dataOrigin: DataOrigin;
  evidenceCount: number;
}

export interface CytoscapeElement {
  data: CytoscapeNodeData | CytoscapeEdgeData;
  group?: "nodes" | "edges";
}

/**
 * Accessible table presentation item for screen-reader and keyboard navigation.
 */
export interface AccessibleRelationshipRow {
  relationshipId: string;
  fromName: string;
  fromType: string;
  relationshipType: string;
  toName: string;
  toType: string;
  assertionStatus: AssertionStatus;
  confidence: number;
  evidenceCount: number;
  dataOrigin: DataOrigin;
}
