import { discoveryRecord } from "@/lib/discovery-record";
import { SavedDiscoveryListening } from "./DiscoveryListening";
import { VaultActions } from "./VaultActions";

export function VaultDiscoveryCard({
  snapshot,
  editableId,
}: {
  snapshot: unknown;
  editableId?: string;
}) {
  const parsed = discoveryRecord.safeParse(snapshot);
  if (!parsed.success) return null;
  const find = parsed.data;
  return (
    <article className="evidence space-y-3">
      <h3 className="text-lg font-semibold">
        <bdi>{find.name}</bdi>
      </h3>
      <p className="studio-label">{find.basis}</p>
      <p className="muted text-sm" dir="auto">
        {find.why}
      </p>
      <SavedDiscoveryListening find={find} />
      <div className="flex flex-wrap items-center gap-3">
        <a className="inline-action" href={find.url} target="_blank" rel="noreferrer">
          Open find
        </a>
        <a className="inline-action" href={find.evidence.url} target="_blank" rel="noreferrer">
          View evidence
        </a>
        {editableId && <VaultActions action="remove" id={editableId} />}
      </div>
    </article>
  );
}
