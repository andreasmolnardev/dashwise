import { Link } from "react-router-dom";
import { metadesignComponents, metadesignProposals } from "../registry";

export default function MetadesignHomePage() {
  return (
    <div className="space-y-10">
      <header className="space-y-1 border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <h1 className="text-2xl font-semibold text-neutral-950 dark:text-neutral-50">metadesign</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          in-app design wiki rendering live dashwise tokens, primitives, and custom components.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">foundation</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            to="/metadesign/design-system"
            className="rounded-lg border border-neutral-200 p-4 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900"
          >
            <div className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
              design system
            </div>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              color tokens, frosted surfaces, typography, spacing, radii, and base primitives.
            </p>
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">components</h2>
        <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {metadesignComponents.map((component) => (
            <Link
              key={component.slug}
              to={`/metadesign/components/${component.slug}`}
              className="group rounded-md border border-transparent p-2.5 transition-colors hover:border-neutral-200 hover:bg-neutral-50 dark:hover:border-neutral-800 dark:hover:bg-neutral-900"
            >
              <div className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                {component.title}
              </div>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                {component.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">proposals</h2>
        {metadesignProposals.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            no active proposals yet.
          </p>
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
      </section>
    </div>
  );
}
