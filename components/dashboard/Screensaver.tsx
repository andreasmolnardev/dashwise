"use client";

import { useConfig } from "@/context/ConfigContext";
import { useEffect, useRef, useState } from "react";
import { loadFont } from "@/lib/loadFont";
import ClockWidget from "../widgets/ClockWidget";

type PageTemplateId = "inactive-clock" | "clockface";

const PAGE_TEMPLATES = {
  "inactive-clock": {
    label: "Inactive clock",
    helper: "night mode · tap to wake",
    detail: "Soft digits on charcoal keeps things calm when idle",
    background: "bg-gradient-to-br from-slate-900 via-black to-black/40",
    color: "rgba(255,255,255,0.9)",
    weight: "light",
    size: 4,
  },
  "clockface": {
    label: "Clockface",
    helper: "weather · notifications · daily briefing",
    detail: "Smart-display styling with richer gradients",
    background: "bg-gradient-to-br from-slate-950 to-slate-800",
    color: "rgba(255,255,255,0.95)",
    weight: "semibold",
    size: 4.5,
  },
} as const;

type ScreensaverPage = {
  id: string;
  name: string;
  template: PageTemplateId;
};

const FALLBACK_PAGES: ScreensaverPage[] = [
  { id: "inactive-clock-default", name: "Ambient", template: "inactive-clock" },
  { id: "clockface-default", name: "Smart display", template: "clockface" },
];

const ensureConfig = (base: any) => {
  const pages = base?.pages?.length ? base.pages : FALLBACK_PAGES;
  return { ...base, pages };
};

export default function Screensaver({ active, onExit }: { active: boolean; onExit: () => void }) {
  const { config } = useConfig();
  const [fontFiles, setFontFiles] = useState<{ name: string; path: string }[]>([]);
  const [screensaverConfig, setScreensaverConfig] = useState(() =>
    ensureConfig(config.appearance?.screensaver || {})
  );
  const [currentPage, setCurrentPage] = useState(0);
  const [showIndicators, setShowIndicators] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/fonts/index.json")
      .then((res) => res.json())
      .then(setFontFiles);

    const checkLocal = () => {
      const local = typeof window !== "undefined" ? localStorage.getItem("dashwise_screensaver_local") : null;
      if (local) {
        setScreensaverConfig(ensureConfig(JSON.parse(local)));
      } else {
        setScreensaverConfig(ensureConfig(config.appearance?.screensaver || {}));
      }
    };

    checkLocal();
    window.addEventListener("dashwise_local_config_updated", checkLocal);
    return () => window.removeEventListener("dashwise_local_config_updated", checkLocal);
  }, [config.appearance?.screensaver]);

  const homePageFont = config.appearance?.clock?.defaultFont || "MomoTrustDisplay";
  useEffect(() => {
    if (!homePageFont) return;
    const fontDetails = fontFiles.find((f) => f.name === homePageFont);
    if (fontDetails) {
      loadFont(homePageFont, fontDetails.path);
    }
  }, [homePageFont, fontFiles]);

  useEffect(() => {
    if (!active) return;
    setCurrentPage(0);
    scrollRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [active]);

  useEffect(() => {
    if (!active) return;
    setShowIndicators(true);
    let timeout: ReturnType<typeof setTimeout>;
    const show = () => {
      setShowIndicators(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setShowIndicators(false), 2500);
    };
    window.addEventListener("mousemove", show);
    window.addEventListener("touchstart", show);
    show();
    return () => {
      window.removeEventListener("mousemove", show);
      window.removeEventListener("touchstart", show);
      clearTimeout(timeout);
    };
  }, [active]);

  if (!active) return null;

  const pages: ScreensaverPage[] = screensaverConfig.pages?.length
    ? screensaverConfig.pages
    : FALLBACK_PAGES;

  const scrollToPage = (index: number, behavior: ScrollBehavior = "smooth") => {
    if (!scrollRef.current) return;
    const width = scrollRef.current.clientWidth;
    scrollRef.current.scrollTo({ left: width * index, behavior });
    setCurrentPage(index);
  };

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, clientWidth } = scrollRef.current;
    const index = Math.round(scrollLeft / clientWidth);
    setCurrentPage(Math.min(Math.max(index, 0), pages.length - 1));
  };

  return (
    <div
      className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[100] flex items-center justify-center px-4 py-6"
      onClick={onExit}
    >
      <div
        className="relative flex h-full w-full flex-col overflow-hidden rounded-[32px]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative mt-0 flex-1 overflow-hidden">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scroll-smooth"
          >
            {pages.map((page) => {
              const template = PAGE_TEMPLATES[page.template] ?? PAGE_TEMPLATES["inactive-clock"];
              return (
                <div
                  key={page.id}
                  className={`snap-center flex-shrink-0 min-h-full w-full rounded-[32px] border border-white/10 bg-gradient-to-br ${template.background}`}
                >
                  <div className="flex h-full flex-col items-center justify-center">
                    <ClockWidget
                      format={(config?.global?.["time-format"] as "12h" | "24h") || "24h"}
                      font={homePageFont}
                      weight={template.weight}
                      color={template.color}
                      style={{ fontSize: `${template.size}rem` }}
                      className="p-0"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div
            className={`absolute left-0 right-0 flex justify-center gap-2 transition-all duration-200 ${
              showIndicators ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
            }`}
            style={{ bottom: "50px" }}
          >
            {pages.map((_, index) => (
              <button
                key={`dot-${index}`}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  scrollToPage(index);
                }}
                className={`h-3 w-3 rounded-full border border-white/30 transition-all ${
                  currentPage === index ? "bg-white" : "bg-white/40"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
