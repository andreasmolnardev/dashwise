import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function OnThisPageToc({
  containerRef,
  watchKey,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  watchKey: string;
}) {
  const [items, setItems] = useState<TocItem[]>([]);
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const collect = () => {
      const headings = Array.from(root.querySelectorAll<HTMLHeadingElement>("h2, h3"));
      const used = new Set<string>();
      const collected: TocItem[] = [];

      for (const el of headings) {
        const text = (el.textContent ?? "").trim();
        if (!text) continue;

        let id = el.id || slugify(text);
        if (!id) continue;
        if (used.has(id)) {
          let i = 2;
          while (used.has(`${id}-${i}`)) i += 1;
          id = `${id}-${i}`;
        }
        used.add(id);
        if (!el.id) el.id = id;
        el.style.scrollMarginTop = "2rem";

        collected.push({
          id,
          text,
          level: el.tagName === "H3" ? 3 : 2,
        });
      }

      setItems(collected);
      if (collected.length > 0) {
        setActiveId((prev) => (collected.some((i) => i.id === prev) ? prev : collected[0].id));
      }
    };

    collect();
    const observer = new MutationObserver(collect);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [containerRef, watchKey]);

  useEffect(() => {
    if (items.length === 0) return;

    const handleScroll = () => {
      let current = items[0].id;
      for (const item of items) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 120) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [items]);

  if (items.length === 0) return null;

  return (
    <aside
      aria-label="On this page"
      className="hidden w-48 shrink-0 xl:block"
    >
      <div className="sticky top-8 space-y-2.5 text-xs">
        <div className="font-medium text-neutral-500 dark:text-neutral-400">on this page</div>
        <nav className="space-y-1.5">
          {items.map((item) => {
            const active = activeId === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  const target = document.getElementById(item.id);
                  if (target) {
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                    setActiveId(item.id);
                  }
                }}
                className={cn(
                  "block truncate transition-colors",
                  item.level === 3 && "pl-3",
                  active
                    ? "font-medium text-neutral-950 dark:text-neutral-50"
                    : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100",
                )}
              >
                {item.text}
              </a>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
