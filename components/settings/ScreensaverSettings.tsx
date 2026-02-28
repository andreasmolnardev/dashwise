"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { useConfig } from "@/context/ConfigContext";
import { useState, useEffect, useMemo } from "react";
import fonts from "@/public/fonts/index.json";
import { writeToConfig } from "@/lib/frontend/data/MUTATE/config/writeToConfig";
import ClockWidget from "../widgets/ClockWidget";
import { loadFont } from "@/lib/loadFont";
import { Plus, Trash2 } from "lucide-react";

type PageTemplateId = "inactive-clock" | "clockface";

type ScreensaverPage = {
  id: string;
  name: string;
  template: PageTemplateId;
};

const PAGE_TEMPLATES: Record<
  PageTemplateId,
  {
    label: string;
    description: string;
    detail: string;
    accent: string;
    preview: {
      background: string;
      color: string;
      weight: "light" | "normal" | "semibold";
      size: number;
      tileSize: number;
      badge?: string;
      helper?: string;
    };
  }
> = {
  "inactive-clock": {
    label: "Inactive Clock",
    description: "Soft digits and a charcoal glow keep the room calm.",
    detail: "A minimal screen that only lights up a soft clock during idle moments.",
    accent:
      "bg-gradient-to-br from-white/5 via-white/0 to-white/5 border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.35)]",
    preview: {
      background: "bg-gradient-to-br from-slate-900 via-black to-black/60",
      color: "rgba(255,255,255,0.9)",
      weight: "light",
      size: 4,
      tileSize: 3,
      badge: "Ambient",
      helper: "Night mode · tap to wake",
    },
  },
  clockface: {
    label: "Clockface",
    description: "Smart-display vibes inspired by Google Home’s lock screen.",
    detail: "Bold numerals, contextual helpers, and layered gradients for a premium smart display look.",
    accent:
      "bg-gradient-to-br from-sky-600/30 via-violet-600/30 to-indigo-900/30 border border-white/15 shadow-[0_15px_50px_rgba(15,23,42,0.8)]",
    preview: {
      background: "bg-gradient-to-br from-slate-950 to-slate-800",
      color: "rgba(255,255,255,0.95)",
      weight: "semibold",
      size: 4.5,
      tileSize: 3.2,
      badge: "Smart display",
      helper: "Weather · notifications · daily briefing",
    },
  },
};

const generatePageId = (template: PageTemplateId) => {
  const baseId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${template}-${baseId}`;
};

const createPageFromTemplate = (template: PageTemplateId): ScreensaverPage => ({
  id: generatePageId(template),
  name: PAGE_TEMPLATES[template].label,
  template,
});

const ensureScreensaverConfig = (base: any, fallbackPages: ScreensaverPage[]) => {
  const pages =
    base?.pages && base.pages.length
      ? base.pages
      : fallbackPages.map((page) => ({ ...page }));
  return { ...base, pages };
};

export default function ScreensaverSettings() {
  const { config, refreshConfig } = useConfig();
  const fallbackPages = useMemo(
    () => [createPageFromTemplate("inactive-clock"), createPageFromTemplate("clockface")],
    []
  );
  const [scope, setScope] = useState<"global" | "local">("global");
  const [screensaverConfig, setScreensaverConfig] = useState(() =>
    ensureScreensaverConfig(config.appearance?.screensaver || {}, fallbackPages)
  );
  const [selectedPageId, setSelectedPageId] = useState(() => {
    const existingPages = config.appearance?.screensaver?.pages;
    if (existingPages?.length) {
      return existingPages[0].id;
    }
    return fallbackPages[0].id;
  });
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);

  const pageList =
    screensaverConfig.pages && screensaverConfig.pages.length
      ? screensaverConfig.pages
      : fallbackPages;
  const selectedPage = pageList.find((page) => page.id === selectedPageId) ?? pageList[0];
  const selectedTemplate = selectedPage ? PAGE_TEMPLATES[selectedPage.template] : undefined;
  const homePageFont = config.appearance?.clock?.defaultFont || "MomoTrustDisplay";

  useEffect(() => {
    if (!homePageFont) return;
    const fontDetails = fonts.find((f) => f.name === homePageFont);
    if (fontDetails) {
      loadFont(homePageFont, fontDetails.path);
    }
  }, [homePageFont]);

  useEffect(() => {
    const local =
      typeof window !== "undefined" ? localStorage.getItem("dashwise_screensaver_local") : null;
    if (local) {
      const parsed = JSON.parse(local);
      const normalized = ensureScreensaverConfig(parsed, fallbackPages);
      setScope("local");
      setScreensaverConfig(normalized);
      setSelectedPageId((prev) =>
        normalized.pages?.some((page: ScreensaverPage) => page.id === prev)
          ? prev
          : normalized.pages?.[0]?.id ?? fallbackPages[0].id
      );
    } else {
      const normalized = ensureScreensaverConfig(config.appearance?.screensaver || {}, fallbackPages);
      setScope("global");
      setScreensaverConfig(normalized);
      setSelectedPageId((prev) =>
        normalized.pages?.some((page: ScreensaverPage) => page.id === prev)
          ? prev
          : normalized.pages?.[0]?.id ?? fallbackPages[0].id
      );
    }
  }, [config.appearance?.screensaver, fallbackPages]);

  const updateScreensaverConfig = async (newPart: any) => {
    const updatedScreensaver = { ...screensaverConfig, ...newPart };
    setScreensaverConfig(updatedScreensaver);

    if (scope === "local" && typeof window !== "undefined") {
      localStorage.setItem("dashwise_screensaver_local", JSON.stringify(updatedScreensaver));
      window.dispatchEvent(new Event("dashwise_local_config_updated"));
    } else if (scope === "global") {
      const updatedAppearance = {
        ...config.appearance,
        screensaver: updatedScreensaver,
      };
      await writeToConfig("appearance", updatedAppearance);
      await refreshConfig();
    }
  };

  const pageTemplateEntries = Object.entries(PAGE_TEMPLATES) as [
    PageTemplateId,
    (typeof PAGE_TEMPLATES)[PageTemplateId]
  ][];

  const handleTemplateSelect = (templateId: PageTemplateId) => {
    const newPage = createPageFromTemplate(templateId);
    const updatedPages = [...pageList, newPage];
    void updateScreensaverConfig({ pages: updatedPages });
    setSelectedPageId(newPage.id);
    setShowTemplatePicker(false);
  };

  const handlePageNameChange = (value: string) => {
    setScreensaverConfig((prev) => ({
      ...prev,
      pages: prev.pages?.map((page: ScreensaverPage) =>
        page.id === selectedPage?.id ? { ...page, name: value } : page
      ),
    }));
  };

  const persistPageName = () => {
    if (!selectedPage) return;
    void updateScreensaverConfig({ pages: pageList });
  };

  const handleRemovePage = () => {
    if (!selectedPage || pageList.length <= 1) return;
    const updatedPages = pageList.filter((page) => page.id !== selectedPage.id);
    void updateScreensaverConfig({ pages: updatedPages });
    setSelectedPageId(updatedPages[0]?.id ?? fallbackPages[0].id);
  };

  const renderTemplatePreview = (templateId: PageTemplateId) => {
    const template = PAGE_TEMPLATES[templateId];
    return (
      <div
        className={`mt-3 rounded-2xl border border-white/10 ${template.preview.background} p-3`}
      >
        <span className="text-3xl font-semibold" style={{ color: template.preview.color }}>
          12:45
        </span>
        {template.preview.helper && (
          <p className="mt-2 text-[11px] uppercase tracking-[0.3em] text-white/60 text-center">
            {template.preview.helper}
          </p>
        )}
      </div>
    );
  };

  const renderSelectedPreview = () => {
    if (!selectedTemplate) return null;
    const preview = selectedTemplate.preview;
    return (
      <div className={`rounded-3xl border border-white/10 ${preview.background} p-4`}>
        <ClockWidget
          format={(config?.global?.["time-format"] as "12h" | "24h") || "24h"}
          font={homePageFont}
          weight={preview.weight}
          color={preview.color}
          style={{ fontSize: `${preview.size}rem` }}
          className="p-0"
        />
        {preview.badge && (
          <p className="mt-2 text-[11px] uppercase tracking-[0.3em] text-white/60">
            {preview.badge}
          </p>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="flex flex-col gap-2 mb-4">
        <h1 className="text-3xl font-semibold">Screensaver</h1>
        <div className="flex bg-white/5 p-1 border border-white/10 w-fit rounded-full gap-2">
          <button
            onClick={() => {
              setScope("global");
              if (typeof window !== "undefined") {
                localStorage.removeItem("dashwise_screensaver_local");
              }
              const normalized = ensureScreensaverConfig(config.appearance?.screensaver || {}, fallbackPages);
              setScreensaverConfig(normalized);
              setSelectedPageId(normalized.pages?.[0]?.id ?? fallbackPages[0].id);
              if (typeof window !== "undefined") {
                window.dispatchEvent(new Event("dashwise_local_config_updated"));
              }
            }}
            className={`px-3 py-1 text-sm rounded-full transition-all ${
              scope === "global" ? "frosted shadow-sm" : "hover:bg-white/5 border-transparent"
            }`}
          >
            Global
          </button>
          <button
            onClick={() => {
              setScope("local");
              const initialLocal = { ...screensaverConfig };
              if (typeof window !== "undefined") {
                localStorage.setItem("dashwise_screensaver_local", JSON.stringify(initialLocal));
              }
            }}
            className={`px-3 py-1 text-sm rounded-full  transition-all ${
              scope === "local" ? "frosted shadow-sm" : "hover:bg-white/5 border-transparent"
            }`}
          >
            Local (Device)
          </button>
        </div>
      </div>

      <div className="content space-y-6">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Triggers</h2>
          <div className="space-y-4 px-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="show-button">Show screensaver button</Label>
              <Switch
                id="show-button"
                checked={screensaverConfig.showButton || false}
                onCheckedChange={(checked) => updateScreensaverConfig({ showButton: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="inactivity-time">Inactivity time (seconds)</Label>
              <Input
                id="inactivity-time"
                type="number"
                className="w-24 frosted"
                value={screensaverConfig.inactivityTimeout ?? ""}
                onChange={(e) =>
                  setScreensaverConfig({
                    ...screensaverConfig,
                    inactivityTimeout: parseInt(e.target.value, 10),
                  })
                }
                onBlur={(e) =>
                  updateScreensaverConfig({ inactivityTimeout: parseInt(e.target.value, 10) })
                }
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Pages</h2>
          </div>
          <div className="relative">
            <div className="flex gap-3 overflow-x-auto px-2 py-2">
              {pageList.map((page) => {
                const template = PAGE_TEMPLATES[page.template];
                const isActive = selectedPage?.id === page.id;
                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => setSelectedPageId(page.id)}
                    className={`min-w-[220px] flex-shrink-0 rounded-3xl border px-4 py-3 text-left transition-all ${
                      isActive ? "border-white/80 ring-2 ring-white/40" : "border-white/10"
                    } ${template.accent}`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-lg font-semibold">{page.name}</p>
                    </div>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowTemplatePicker((prev) => !prev)}
                className="flex min-w-[180px] flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-white/40 px-4 py-3 text-sm font-semibold text-white/70 transition hover:border-white/70 hover:text-white"
                aria-label="Add screensaver page"
              >
                <Plus className="h-5 w-5" />
                Add page
              </button>
            </div>
            {showTemplatePicker && (
              <div className="absolute left-0 right-0 top-full z-10 mt-3 w-full rounded-3xl border border-white/10 bg-slate-950/80 p-4 backdrop-blur-lg shadow-[0_20px_60px_rgba(2,6,23,0.9)]">
                <div className="text-sm text-white/70">Choose a template for a new page</div>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {pageTemplateEntries.map(([templateId, template]) => (
                    <button
                      key={templateId}
                      type="button"
                      onClick={() => handleTemplateSelect(templateId)}
                      className="flex flex-col gap-3 rounded-2xl border border-white/10 p-4 text-left transition hover:border-white/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold">{template.label}</p>
                          <p className="text-xs text-white/50">{template.description}</p>
                        </div>
                        <span className="text-[10px] uppercase tracking-[0.4em] text-white/60">
                          {template.preview.badge}
                        </span>
                      </div>
                      {renderTemplatePreview(templateId)}
                      <p className="text-xs text-white/40">{template.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 px-2">
            {selectedPage ? (
              <div className="space-y-3 rounded-3xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <Label htmlFor="page-name">Page title</Label>
                  <button
                    type="button"
                    disabled={pageList.length <= 1}
                    onClick={handleRemovePage}
                    className="flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.3em] text-red-300 disabled:text-white/30"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </button>
                </div>
                <Input
                  id="page-name"
                  className="w-full frosted"
                  value={selectedPage.name}
                  onChange={(event) => handlePageNameChange(event.target.value)}
                  onBlur={persistPageName}
                />
                <p className="text-sm text-white/60">
                  {selectedTemplate?.detail ??
                    "Pick a template to begin assembling the pages that will cycle through the screensaver."}
                </p>
                {renderSelectedPreview()}
              </div>
            ) : (
              <p className="text-sm text-white/60">
                Add a page to start composing the layers that cycle during the screensaver.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}