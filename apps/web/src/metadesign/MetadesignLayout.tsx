import { Component, Suspense, useEffect, useMemo, useState, type ErrorInfo, type ReactNode } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { metadesignComponents, metadesignProposals, type MetadesignComponentEntry } from "./registry";

const THEME_STORAGE_KEY = "metadesign:theme";

function useMetadesignTheme() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light") return false;
    if (stored === "dark") return true;
    return true;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
  }, [dark]);

  return { dark, toggle: () => setDark((prev) => !prev) };
}

function groupComponents(entries: MetadesignComponentEntry[]) {
  const groups = new Map<string, MetadesignComponentEntry[]>();
  for (const entry of entries) {
    const key = entry.group ?? "components";
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }
  return Array.from(groups.entries());
}

function SidebarLink({ to, label, end }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "block rounded-md px-2.5 py-1.5 text-sm transition-colors",
          isActive
            ? "bg-neutral-100 font-medium text-neutral-950 dark:bg-neutral-800 dark:text-neutral-50"
            : "text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100",
        )
      }
    >
      {label}
    </NavLink>
  );
}

class ShowcaseErrorBoundary extends Component<
  { resetKey: string; children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Metadesign showcase render error:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-6 text-sm">
          <div className="font-medium text-red-400">showcase failed to render</div>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-neutral-400">
            {this.state.error.message}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function MetadesignLayout() {
  const { dark, toggle } = useMetadesignTheme();
  const location = useLocation();
  const groupedComponents = useMemo(() => groupComponents(metadesignComponents), []);
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            staleTime: Number.POSITIVE_INFINITY,
          },
          mutations: {
            retry: false,
          },
        },
      }),
    [],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <div className={cn(dark && "dark", "min-h-screen")}>
        <div className="flex min-h-screen bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
          <aside className="sticky top-0 z-20 flex h-screen w-60 shrink-0 flex-col border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
              <NavLink to="/metadesign" end className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                metadesign
              </NavLink>
              <button
                type="button"
                onClick={toggle}
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
              >
                {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
            </div>

            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              <div className="space-y-1">
                <div className="px-2.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  foundation
                </div>
                <SidebarLink to="/metadesign" label="overview" end />
                <SidebarLink to="/metadesign/design-system" label="design system" />
              </div>

              {groupedComponents.map(([group, entries]) => (
                <div key={group} className="space-y-1">
                  <div className="px-2.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    {group}
                  </div>
                  {entries.map((component) => (
                    <SidebarLink
                      key={component.slug}
                      to={`/metadesign/components/${component.slug}`}
                      label={component.title}
                    />
                  ))}
                </div>
              ))}

              <div className="space-y-1">
                <div className="px-2.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  proposals
                </div>
                {metadesignProposals.length === 0 ? (
                  <p className="px-2.5 py-1 text-xs text-neutral-400 dark:text-neutral-500">
                    no active proposals
                  </p>
                ) : (
                  metadesignProposals.map((proposal) => (
                    <SidebarLink
                      key={proposal.slug}
                      to={`/metadesign/proposals/${proposal.slug}`}
                      label={proposal.title}
                    />
                  ))
                )}
              </div>
            </nav>

            <div className="border-t border-neutral-200 px-4 py-3 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
              dev-only · live source
            </div>
          </aside>

          <main className="relative z-0 min-w-0 flex-1 px-8 py-8">
            <div className="mx-auto max-w-6xl">
              <ShowcaseErrorBoundary resetKey={location.pathname}>
                <Suspense
                  fallback={
                    <div className="py-12 text-sm text-neutral-500 dark:text-neutral-400">
                      loading showcase...
                    </div>
                  }
                >
                  <Outlet />
                </Suspense>
              </ShowcaseErrorBoundary>
            </div>
          </main>
        </div>
      </div>
    </QueryClientProvider>
  );
}
