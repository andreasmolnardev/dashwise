import { useState } from "react";
import { Icon as IconifyIcon } from "@iconify-icon/react";
import { MaterialSymbolsIcon, SearchTrigger, SpotlightSearchDialog } from "@dashwise/ui";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

type PreviewItem = {
  section: string;
  filter: string;
  title: string;
  subtitle: string;
  icon: string;
};

const FILTER_PILLS = [
  { id: "all", label: "All" },
  { id: "links", label: "Links" },
  { id: "integrations", label: "Integrations" },
  { id: "actions", label: "Actions" },
  { id: "pages", label: "Pages" },
];

const SAMPLE_ITEMS: PreviewItem[] = [
  { section: "Frequently used", filter: "links", title: "Proxmox VE", subtitle: "https://pve.local:8006", icon: "dns" },
  { section: "Frequently used", filter: "links", title: "Grafana", subtitle: "https://grafana.local", icon: "monitoring" },
  { section: "Integrations", filter: "integrations", title: "Jellyfin", subtitle: "2 active streams · media", icon: "movie" },
  { section: "Actions", filter: "actions", title: "Toggle theme", subtitle: "switch light / dark frosted surface", icon: "contrast" },
  { section: "Pages", filter: "pages", title: "homelab", subtitle: "dashboard page", icon: "home" },
];

function CommandBarPreview({
  query,
  onQueryChange,
  activeFilter,
  onFilterChange,
  highlightIndex,
  onHighlightChange,
  onClose,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  activeFilter: string;
  onFilterChange: (value: string) => void;
  highlightIndex: number;
  onHighlightChange: (index: number) => void;
  onClose?: () => void;
}) {
  const filtered = SAMPLE_ITEMS.filter((item) => {
    const matchesFilter = activeFilter === "all" || item.filter === activeFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q);
    return matchesFilter && matchesQuery;
  });

  const safeIndex = filtered.length > 0 ? Math.min(highlightIndex, filtered.length - 1) : 0;
  const activeItem = filtered[safeIndex];

  return (
    <div className="flex h-full min-h-[24rem] flex-col">
      <div className="flex min-w-0 flex-col">
        <div className="flex h-14 min-w-0 items-center px-3">
          <div className="relative flex h-10 min-w-0 flex-1 items-center gap-3 rounded-full frosted px-3">
            <input
              value={query}
              type="text"
              name="metadesign-command-search"
              onChange={(e) => {
                onQueryChange(e.target.value);
                onHighlightChange(0);
              }}
              placeholder="Search your links, integrations, or press Enter to search the web..."
              autoComplete="off"
              spellCheck={false}
              className="relative z-10 h-full min-w-0 flex-1 border-none bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground/50 focus:outline-none"
              aria-label="Command search"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange("")}
                className="shrink-0 rounded-full p-2 text-foreground/65 transition-colors hover:bg-white/10 hover:text-foreground"
                aria-label="Delete Input"
              >
                <IconifyIcon icon="mynaui:delete-solid" className="size-4" />
              </button>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter shortcuts by type"
          className="flex items-center gap-1.5 overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FILTER_PILLS.map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onFilterChange(pill.id);
                  onHighlightChange(0);
                }}
                className={
                  active
                    ? "shrink-0 rounded-full border border-transparent bg-foreground/90 px-3 py-1 text-xs font-medium text-background shadow-sm transition-colors"
                    : "shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-foreground/85 transition-colors hover:bg-white/15 hover:text-foreground"
                }
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-2.5 pb-16 pt-1">
        {filtered.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-foreground/50">no matches</p>
        ) : (
          filtered.map((item, index) => {
            const showSection =
              !query && (index === 0 || filtered[index - 1]?.section !== item.section);
            const isHighlighted = index === safeIndex;

            return (
              <div key={`${item.section}-${item.title}`}>
                {showSection && (
                  <div className="mt-1 px-2 py-1.5 text-xs font-semibold text-foreground/60">
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onMouseEnter={() => onHighlightChange(index)}
                  onClick={() => onClose?.()}
                  className={`mx-0.5 flex w-[calc(100%-0.25rem)] items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors ${
                    isHighlighted ? "bg-white/15 text-foreground" : "text-foreground/85 hover:bg-white/10"
                  }`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                    <MaterialSymbolsIcon name={item.icon} size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    <span className="block truncate text-xs text-foreground/55">{item.subtitle}</span>
                  </span>
                  <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-foreground/70">
                    {item.filter}
                  </span>
                </button>
              </div>
            );
          })
        )}
      </div>

      <section className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/25 via-black/10 to-transparent px-4 pb-2 pt-4">
        <div className="grid min-h-12 grid-cols-3 items-center text-xs text-foreground/70">
          <button
            type="button"
            onClick={() => onClose?.()}
            className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full frosted px-3 py-1.5 justify-self-start"
          >
            <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] px-1 text-[10px] text-foreground/80">
              esc
            </kbd>
            Close
          </button>
          <span className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full frosted px-3 py-1.5 justify-self-center">
            <span className="max-w-[34vw] truncate">
              {activeItem ? `Open ${activeItem.title}` : "Select an item"}
            </span>
            <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] px-1 text-[10px] text-foreground/80">
              ↵
            </kbd>
          </span>
          <span className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full frosted px-3 py-1.5 text-foreground/80 justify-self-end">
            <IconifyIcon icon="glyphs:arrow-external-bold" />
            More Actions
            <kbd className="inline-flex h-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] px-1.5 text-[10px] text-foreground/80">
              (*)
            </kbd>
          </span>
        </div>
      </section>
    </div>
  );
}

export default function SearchShowcase() {
  const [open, setOpen] = useState(false);
  const [dialogQuery, setDialogQuery] = useState("");
  const [dialogFilter, setDialogFilter] = useState("all");
  const [dialogIndex, setDialogIndex] = useState(0);

  const [inlineQuery, setInlineQuery] = useState("");
  const [inlineFilter, setInlineFilter] = useState("all");
  const [inlineIndex, setInlineIndex] = useState(0);

  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="search trigger"
        description="Click the trigger to open the live SpotlightSearchDialog modal."
        defaultSurface="frosted-dark"
        code={`import { SearchTrigger, SpotlightSearchDialog } from "@dashwise/ui";

<SearchTrigger onClick={() => setOpen(true)} />
<SpotlightSearchDialog open={open} onOpenChange={setOpen}>
  {/* CommandBar content */}
</SpotlightSearchDialog>`}
      >
        <div className="flex justify-center py-2">
          <SearchTrigger onClick={() => setOpen(true)} />
        </div>
        <SpotlightSearchDialog open={open} onOpenChange={setOpen}>
          <CommandBarPreview
            query={dialogQuery}
            onQueryChange={setDialogQuery}
            activeFilter={dialogFilter}
            onFilterChange={setDialogFilter}
            highlightIndex={dialogIndex}
            onHighlightChange={setDialogIndex}
            onClose={() => setOpen(false)}
          />
        </SpotlightSearchDialog>
      </ShowcaseFrame>

      <ShowcaseFrame
        title="opened search (spotlight command bar)"
        description="Inline preview matching CommandBar inside SpotlightSearchDialog (apps/web/src/components/widgets/CommandBar.tsx)."
        defaultSurface="frosted-dark"
      >
        <div className="mx-auto w-full max-w-[760px]">
          <div className="frosted relative overflow-hidden rounded-3xl text-foreground shadow-2xl">
            <CommandBarPreview
              query={inlineQuery}
              onQueryChange={setInlineQuery}
              activeFilter={inlineFilter}
              onFilterChange={setInlineFilter}
              highlightIndex={inlineIndex}
              onHighlightChange={setInlineIndex}
            />
          </div>
        </div>
      </ShowcaseFrame>
    </div>
  );
}
