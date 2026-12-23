import { lazy, Suspense, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { getMetadesignComponent, type MetadesignComponentEntry } from "../registry";

const showcaseCache = new Map<string, ComponentType>();

function getLazyShowcase(entry: MetadesignComponentEntry): ComponentType {
  const cached = showcaseCache.get(entry.slug);
  if (cached) return cached;
  const Loaded = lazy(entry.load);
  showcaseCache.set(entry.slug, Loaded);
  return Loaded;
}

export default function ComponentShowcasePage() {
  const { slug = "" } = useParams();
  const entry = getMetadesignComponent(slug);

  if (!entry) {
    return (
      <div className="space-y-3 py-8">
        <h1 className="text-xl font-semibold">component not found</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          no showcase is registered for <code>{slug}</code>.
        </p>
        <Link to="/metadesign" className="text-sm underline">
          back to overview
        </Link>
      </div>
    );
  }

  const Showcase = getLazyShowcase(entry);

  return (
    <div key={entry.slug} className="space-y-8">
      <header className="space-y-1.5 border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold text-neutral-950 dark:text-neutral-50">
            {entry.title}
          </h1>
          <code className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
            {entry.sourcePath}
          </code>
        </div>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">{entry.description}</p>
      </header>

      <Suspense
        key={entry.slug}
        fallback={
          <div className="py-8 text-sm text-neutral-500 dark:text-neutral-400">
            loading component...
          </div>
        }
      >
        <Showcase />
      </Suspense>
    </div>
  );
}
