import { PublicCatalogListening } from "./DiscoveryListening";
import { VaultActions } from "./VaultActions";
import { VaultSuggestionReview } from "./VaultSuggestionReview";

export function VaultSuggestedTrack({
  suggestion,
  pendingId,
  editableId,
}: {
  suggestion: { title: string; url: string; note: string | null };
  pendingId?: string;
  editableId?: string;
}) {
  const { title, note, url } = suggestion;
  return (
    <article className="evidence space-y-3">
      <h3 className="text-lg font-semibold">
        <bdi>{title}</bdi>
      </h3>
      <p className="studio-label">{pendingId ? "Awaiting review" : "Listener suggestion"}</p>
      {note && (
        <p className="muted text-sm" dir="auto">
          {note}
        </p>
      )}
      <PublicCatalogListening key={url} url={url} name={title} />
      <div className="highlight-actions">
        <a className="inline-action" href={url} target="_blank" rel="noreferrer">
          Open source record
        </a>
        {editableId && <VaultActions action="remove" id={editableId} />}
      </div>
      {pendingId && <VaultSuggestionReview id={pendingId} title={title} />}
    </article>
  );
}
