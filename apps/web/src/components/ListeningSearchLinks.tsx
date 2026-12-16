import { ArrowUpRight } from "lucide-react";

export function ListeningSearchLinks({ query }: { query: string }) {
  const term = encodeURIComponent(query);
  return (
    <div className="highlight-actions">
      <a
        className="inline-action"
        href={`https://bandcamp.com/search?q=${term}`}
        target="_blank"
        rel="noopener"
      >
        Search Bandcamp <ArrowUpRight size={14} aria-hidden="true" />
      </a>
      <a
        className="inline-action"
        href={`https://www.youtube.com/results?search_query=${term}`}
        target="_blank"
        rel="noopener"
      >
        Search YouTube <ArrowUpRight size={14} aria-hidden="true" />
      </a>
    </div>
  );
}
