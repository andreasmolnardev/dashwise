
import { useConfig } from "@/context/ConfigContext";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

interface LinkType {
  name?: string;
  url?: string;
  icon?: string;
  linkGroup?: string;
  statusCheck?: boolean;
}
import { PaginatedCarouselViewComponent } from "./PaginatedCarouselView";

export default function LinkView() {
  const { config } = useConfig();
  const [activeGroup, setActiveGroup] = useState(config.linkGroups[0]);

  const filtered = config.links.filter(
    (link: LinkType) => link.linkGroup === activeGroup
  );
  const [statusMap, setStatusMap] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, number>>({});

  const checksInitiated = useRef(false);

  useEffect(() => {
    if (checksInitiated.current) return; // skip duplicate runs in dev
    checksInitiated.current = true;

    const runChecks = async () => {
      for (const link of filtered) {
        if (!link.statusCheck || !link.url) continue;

        const url = link.url;
        const status = await checkStatus(url);
        setStatusMap((prev) => ({ ...prev, [url]: status }));

        if (timersRef.current[url]) continue;
        const id = window.setInterval(async () => {
          const status = await checkStatus(url);
          setStatusMap((prev) => ({ ...prev, [url]: status }));
        }, 30000);
        timersRef.current[url] = id;
      }
    };
    runChecks();

    return () => {
      Object.values(timersRef.current).forEach(clearInterval);
      timersRef.current = {};
    };
  }, [filtered]);
  
  return (
    <div className="space-y-2">
      {/* GROUP BUTTONS */}
      <div className="flex gap-2">
        {config.linkGroups.map((g) => (
          <button
            key={g}
            onClick={() => setActiveGroup(g)}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-medium transition",
              activeGroup === g
                ? "bg-white/20 backdrop-blur-md text-white border border-(--primary)"
                : "bg-white/10 text-gray-100 hover:bg-white/20"
            )}
          >
            {g}
          </button>
        ))}
      </div>

      {/* PAGINATED LINKS */}
      <PaginatedCarouselViewComponent minColWidth={140}>
        {filtered.map((link: LinkType) => {
          const active = link.url ? statusMap[link.url] : undefined;
          const showDot = Boolean(link.statusCheck);

          return (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col items-center justify-between space-y-2 frosted rounded-2xl p-2 hover:text-(primary) transition-colors min-h-18"
            >
              <div
                className="h-[35px] w-[35px] bg-white group-hover:bg-(--primary) transition"
                style={{
                  maskImage: `url(${link.icon})`,
                  WebkitMaskImage: `url(${link.icon})`,
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "center",
                  WebkitMaskPosition: "center",
                  maskSize: "contain",
                  WebkitMaskSize: "contain",
                }}
              />
              <div className="flex items-center gap-2">
                {showDot && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: active === undefined ? "#9CA3AF" : active ? "var(--primary)" : "#6B7280",
                    }}
                    aria-hidden
                  />
                )}
                <span className="text-sm text-white">{link.name}</span>
              </div>
            </a>
          );
        })}
      </PaginatedCarouselViewComponent>
    </div>
  );
}

async function checkStatus(url: string) {
  return new Promise<boolean>((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => {
      img.src = ""; // cancel request
      resolve(false);
    }, 5000); // 5s timeout

    img.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };

    let faviconUrl = url;
    if (!faviconUrl.endsWith("/favicon.ico")) {
      faviconUrl = faviconUrl.replace(/\/+$/, "") + "/favicon.ico";
    }

    // append timestamp to bypass caching
    img.src = faviconUrl + (faviconUrl.includes("?") ? "&" : "?") + Date.now();
  });
};