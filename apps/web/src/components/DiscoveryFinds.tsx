import { ArrowUpRight, Route } from "lucide-react";
import type { discoveryFinds } from "@/lib/discovery-finds";

export function DiscoveryFinds({ finds }: { finds: ReturnType<typeof discoveryFinds> }) {
  if (!finds.length) return null;

  return (
    <section className="discovery-finds" aria-labelledby="discovery-finds-title">
      <h2 className="section-title" id="discovery-finds-title">
        <Route size={19} aria-hidden="true" /> Found while you searched
      </h2>
      <ul className="discovery-find-list">
        {finds.map(({ url, name, why, basis, evidence }) => (
          <li key={url} className="discovery-find">
            <p className="discovery-find-basis">{basis}</p>
            <h3>
              <bdi>{name}</bdi>
            </h3>
            <p className="muted discovery-find-why" dir="auto">
              {why}
            </p>
            <div className="discovery-find-links">
              <a className="inline-action" href={url} target="_blank" rel="noopener">
                Open find <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <a
                className="inline-action"
                href={evidence.url}
                target="_blank"
                rel="noopener"
                aria-label={`View evidence for ${name} on the record ${evidence.name}`}
              >
                View evidence <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
