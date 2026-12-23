import { Link } from "react-router-dom";
import { metadesignProposals } from "../registry";

export default function ProposalsIndexPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-1.5 border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <h1 className="text-2xl font-semibold text-neutral-950 dark:text-neutral-50">
          proposals
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          active before/after ui proposals scoped to features and initiatives.
        </p>
      </header>

      {metadesignProposals.length === 0 ? (
        <div className="rounded-lg border border-dashed border-neutral-300 p-8 text-center dark:border-neutral-700">
          <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
            no active proposals
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            create a proposal under <code>apps/web/src/metadesign/proposals/&lt;slug&gt;/</code> and
            register it in <code>registry.ts</code>.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {metadesignProposals.map((proposal) => (
            <Link
              key={proposal.slug}
              to={`/metadesign/proposals/${proposal.slug}`}
              className="rounded-lg border border-neutral-200 p-4 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                  {proposal.title}
                </span>
                <span className="rounded border border-neutral-200 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                  {proposal.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {proposal.description}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
