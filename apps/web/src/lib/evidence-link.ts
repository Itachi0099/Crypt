export function evidenceHref(evidence: {
  id: string;
  dataOrigin: "demo" | "real";
  sourceUri: string;
}) {
  return evidence.dataOrigin === "real" ? evidence.sourceUri : `/evidence/${evidence.id}`;
}
