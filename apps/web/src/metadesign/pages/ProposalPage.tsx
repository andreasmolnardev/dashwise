import { lazy, Suspense, useRef, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { OnThisPageToc } from "../components/OnThisPageToc";
import { getMetadesignProposal, type MetadesignProposalEntry } from "../registry";

const proposalCache = new Map<string, ComponentType>();

function getLazyProposal(entry: MetadesignProposalEntry): ComponentType {
  const cached = proposalCache.get(entry.slug);
  if (cached) return cached;
  const Loaded = lazy(entry.load);
  proposalCache.set(entry.slug, Loaded);
  return Loaded;
}

export default function ProposalPage() {
  const { slug = "" } = useParams();
  const entry = getMetadesignProposal(slug);
  const contentRef = useRef<HTMLDivElement>(null);

  if (!entry) {
    return (
      <div className="space-y-3 py-8">
        <h1 className="text-xl font-semibold">proposal not found</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          no active proposal is registered for <code>{slug}</code>.
        </p>
        <Link to="/metadesign" className="text-sm underline">
          back to overview
        </Link>
      </div>
    );
  }

  const Proposal = getLazyProposal(entry);

  return (
    <div key={entry.slug} className="flex items-start gap-10">
      <div ref={contentRef} className="min-w-0 flex-1 space-y-8">
        <header className="space-y-1.5 border-b border-neutral-200 pb-6 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-neutral-950 dark:text-neutral-50">
              {entry.title}
            </h1>
            <span className="rounded border border-neutral-200 px-1.5 py-0.5 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
              {entry.status}
            </span>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">{entry.description}</p>
        </header>

        <Suspense
          key={entry.slug}
          fallback={
            <div className="py-8 text-sm text-neutral-500 dark:text-neutral-400">
              loading proposal...
            </div>
          }
        >
          <Proposal />
        </Suspense>
      </div>

      <OnThisPageToc containerRef={contentRef} watchKey={entry.slug} />
    </div>
  );
}
