"use client";

import { useDeferredValue, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { searchMaterialSymbols, type IconReference } from "@dashwise/app-icon";
import "@dashwise/app-icon/material-symbols.css";
export type { IconReference, IconColor } from "@dashwise/app-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadIconCatalog } from "./IconPicker";

export interface UniversalIconPickerProps {
  value: IconReference | null;
  onChange: (value: IconReference | null) => void;
  mode?: "popover" | "modal";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  disabled?: boolean;
}

type CatalogIcon = { Name: string; Reference: string; SVG: "Yes" | "No"; PNG: "Yes" | "No"; Light: "Yes" | "No"; Dark: "Yes" | "No"; Tags?: string };
type Result = { icon: IconReference; name: string; image?: string };
const RECENT_KEY = "dashwise:recent-icons";
const EMOJIS = [["😀", "smile"], ["😊", "happy"], ["❤️", "heart"], ["⭐", "star"], ["🔥", "fire"], ["🏠", "home"], ["🚀", "rocket"], ["🌍", "world"], ["☁️", "cloud"], ["⚙️", "settings"], ["💻", "computer"], ["📁", "folder"], ["📷", "camera"], ["🎵", "music"], ["🎬", "movie"], ["📅", "calendar"], ["🔒", "lock"], ["💡", "idea"], ["🍿", "popcorn"], ["🎮", "game"]];
const LABELS: Record<IconReference["source"], string> = { material: "Material Symbols Rounded", selfhst: "selfh.st/icons", emoji: "Emojis", url: "Image URL", favicon: "Website favicon" };
const iconKey = (icon: IconReference) => JSON.stringify(icon);

function Preview({ icon, image }: { icon: IconReference; image?: string }) {
  if (icon.source === "material") {
    const color = icon.color;
    const style = color?.kind === "solid" ? { color: color.value } : color?.kind === "gradient" ? { backgroundImage: `linear-gradient(135deg, ${color.from}, ${color.to})`, backgroundClip: "text", color: "transparent" } : undefined;
    return <span aria-hidden="true" style={{ fontFamily: "Dashwise Material Symbols Rounded", fontSize: 28, fontWeight: 400, fontStyle: "normal", lineHeight: 1, fontFeatureSettings: "liga", fontVariationSettings: `'FILL' ${icon.variant === "outlined" ? 0 : 1}`, ...style }}>{icon.value}</span>;
  }
  if (icon.source === "emoji") return <span className="text-2xl">{icon.value}</span>;
  const src = image ?? (icon.source === "selfhst" ? `/icons/svg/${icon.value}.svg` : icon.value);
  return <img src={src} alt="" loading="lazy" className="size-7 object-contain" />;
}

function parseUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!/^(https?:\/\/|localhost(?::\d+)?(?:\/|$)|(?:[\w-]+\.)+[\w-]+(?::\d+)?(?:[/?#]|$)|\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:[/?#]|$))/i.test(trimmed)) return null;
  try { const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`); return ["http:", "https:"].includes(url.protocol) ? url.href : null; } catch { return null; }
}
function readRecent(): IconReference[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(data) ? data.filter((item): item is IconReference => item && typeof item === "object" && ["material", "selfhst", "emoji", "url", "favicon"].includes(item.source) && typeof item.value === "string").slice(0, 24) : [];
  } catch { return []; }
}

export function UniversalIconPicker({ value, onChange, mode = "popover", open, onOpenChange, trigger, disabled }: UniversalIconPickerProps) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const [catalog, setCatalog] = useState<CatalogIcon[]>([]);
  const [recent, setRecent] = useState<IconReference[]>(readRecent);
  const [discovered, setDiscovered] = useState<string | null>(null);
  const [discoverError, setDiscoverError] = useState("");
  const [loading, setLoading] = useState(false);
  const [limit, setLimit] = useState(96);
  const url = parseUrl(query);
  const isImage = !!url && /\.(?:svg|png|jpe?g|gif|webp|ico|avif)(?:[?#]|$)/i.test(url);

  useEffect(() => { let active = true; void loadIconCatalog().then((items) => { if (active) setCatalog(items); }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => {
    setDiscovered(null); setDiscoverError(""); setLoading(false);
    if (!url || isImage) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      void fetch(`/api/v1/icons/discover?url=${encodeURIComponent(url)}`, { signal: controller.signal })
        .then(async (response) => { if (!response.ok) throw new Error("Could not discover an icon"); return response.json() as Promise<{ cachedUrl?: string; url?: string; iconUrl?: string; icon?: string }>; })
        .then((data) => { const found = data.cachedUrl ?? data.url ?? data.iconUrl ?? data.icon; if (!found) throw new Error("No icon found"); setDiscovered(found); })
        .catch(() => { if (!controller.signal.aborted) setDiscoverError("Could not discover an icon for this website."); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [url, isImage]);

  const groups = useMemo<Array<{ label: string; results: Result[] }>>(() => {
    if (url) return [{ label: isImage ? LABELS.url : LABELS.favicon, results: isImage ? [{ icon: { source: "url", value: url } as IconReference, name: url }] : discovered ? [{ icon: { source: "favicon", value: discovered } as IconReference, name: url, image: discovered }] : [] }];
    const matches = (text: string) => text.toLowerCase().includes(deferredQuery);
    const materialResults: Result[] = searchMaterialSymbols(deferredQuery).map(({ name }) => ({ icon: { source: "material", value: name }, name: name.replaceAll("_", " ") }));
    const selfhst: Result[] = catalog.filter((item) => matches(`${item.Name} ${item.Reference} ${item.Tags ?? ""}`)).flatMap((item) => {
      const variants: Array<"light" | "dark" | undefined> = [undefined];
      if (item.Light === "Yes") variants.push("light");
      if (item.Dark === "Yes") variants.push("dark");
      return variants.map((variant) => ({ icon: { source: "selfhst", value: `${item.Reference}${variant ? `-${variant}` : ""}` }, name: `${item.Name}${variant ? ` (${variant})` : ""}`, image: `/icons/${item.SVG === "Yes" ? "svg" : "png"}/${item.Reference}${variant ? `-${variant}` : ""}.${item.SVG === "Yes" ? "svg" : "png"}` } as Result));
    });
    const emojis: Result[] = EMOJIS.filter(([emoji, name]) => matches(`${emoji} ${name}`)).map(([emoji, name]) => ({ icon: { source: "emoji", value: emoji }, name }));
    return [...(!deferredQuery && recent.length ? [{ label: "Recently used", results: recent.map((icon) => ({ icon, name: icon.value })) }] : []), { label: LABELS.material, results: materialResults }, { label: LABELS.selfhst, results: selfhst }, { label: LABELS.emoji, results: emojis }];
  }, [url, isImage, discovered, deferredQuery, catalog, recent]);
  const select = (icon: IconReference) => {
    onChange(icon);
    const next = [icon, ...recent.filter((item) => iconKey(item) !== iconKey(icon))].slice(0, 24);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* Storage can be disabled. */ }
  };
  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-icon-result]"));
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    event.preventDefault();
    const next = current + (event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? 6 : -6);
    buttons[Math.max(0, Math.min(buttons.length - 1, next))]?.focus();
  };
  const updateMaterial = (patch: Partial<IconReference>) => { if (value?.source === "material") select({ ...value, ...patch }); };
  const body = <div className="space-y-4">
    {value && <div className="flex items-center gap-3 rounded-lg border border-white/20 bg-white/10 p-3 shadow-sm backdrop-blur-md"><Preview icon={value} image={undefined} /><div className="min-w-0 flex-1"><div className="truncate text-sm">{value.value.replaceAll("_", " ")}</div><Badge variant="secondary">{LABELS[value.source]}</Badge></div><Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)} aria-label="Remove icon">Remove</Button></div>}
    <Tabs defaultValue="search"><TabsList className="w-full"><TabsTrigger value="search" className="flex-1">Search</TabsTrigger><TabsTrigger value="customize" className="flex-1">Customize</TabsTrigger></TabsList>
      <TabsContent value="search" className="space-y-3"><Input placeholder="Search or enter URL" aria-label="Search or enter URL" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(96); }} />
        <div className="max-h-72 overflow-y-auto" onScroll={(event) => { const el = event.currentTarget; if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) setLimit((count) => count + 96); }} onKeyDown={navigate}>
          {loading && <p className="text-muted-foreground text-sm">Discovering icon…</p>}{discoverError && <p role="status" className="text-muted-foreground text-sm">{discoverError}</p>}
          {groups.map((group) => group.results.length > 0 && <section key={group.label} className="mb-4"><h3 className="text-muted-foreground mb-2 text-sm">{group.label}</h3><div className="grid grid-cols-6 gap-1">{group.results.slice(0, limit).map((result) => <button type="button" data-icon-result key={iconKey(result.icon)} title={result.name} aria-label={`${result.name}, ${group.label}`} aria-pressed={!!value && iconKey(value) === iconKey(result.icon)} onClick={() => select(result.icon)} className="hover:bg-accent focus-visible:ring-ring flex aspect-square items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none aria-pressed:bg-accent"><Preview icon={result.icon} image={result.image} /></button>)}</div></section>)}
        </div></TabsContent>
      <TabsContent value="customize" className="space-y-3">{value?.source === "material" ? <><div className="flex justify-center rounded-lg border border-white/20 bg-white/10 p-6"><Preview icon={value} /></div><div className="space-y-2"><p className="text-sm">Variant</p><div className="flex gap-2">{(["filled", "outlined"] as const).map((variant) => <Button type="button" key={variant} size="sm" variant={(value.variant ?? "filled") === variant ? "default" : "outline"} onClick={() => updateMaterial({ variant })}>{variant}</Button>)}</div></div><div className="space-y-2"><p className="text-sm">Color</p><div className="flex flex-wrap gap-2">{(["theme", "solid", "gradient"] as const).map((type) => <Button type="button" key={type} size="sm" variant={(value.color?.kind ?? "theme") === type ? "default" : "outline"} onClick={() => updateMaterial({ color: type === "theme" ? { kind: type } : type === "solid" ? { kind: type, value: "#38bdf8" } : { kind: type, from: "#38bdf8", to: "#a855f7" } })}>{type}</Button>)}</div>{value.color?.kind === "solid" && <Input type="color" aria-label="Icon color" value={value.color.value} onChange={(event) => updateMaterial({ color: { kind: "solid", value: event.target.value } })} />}{value.color?.kind === "gradient" && <div className="flex gap-2"><Input type="color" aria-label="Gradient start" value={value.color.from} onChange={(event) => updateMaterial({ color: { kind: "gradient", from: event.target.value, to: value.color?.kind === "gradient" ? value.color.to : "#a855f7" } })} /><Input type="color" aria-label="Gradient end" value={value.color.to} onChange={(event) => updateMaterial({ color: { kind: "gradient", from: value.color?.kind === "gradient" ? value.color.from : "#38bdf8", to: event.target.value } })} /></div>}</div></> : <p className="text-muted-foreground text-sm">Select a Material Symbol to customize its appearance.</p>}</TabsContent>
    </Tabs>
  </div>;
  const triggerElement = trigger ?? <Button type="button" variant="outline" disabled={disabled}>{value ? <><Preview icon={value} /> <span>Change icon</span></> : "Choose icon"}</Button>;
  if (mode === "modal") return <Dialog open={open} onOpenChange={onOpenChange}><DialogTrigger asChild>{triggerElement}</DialogTrigger><DialogContent className="border-white/20 bg-background/90 backdrop-blur-md"><DialogTitle>Choose an icon</DialogTitle>{body}</DialogContent></Dialog>;
  return <Popover open={open} onOpenChange={onOpenChange}><PopoverTrigger asChild>{triggerElement}</PopoverTrigger><PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] border-white/20 bg-background/90 backdrop-blur-md">{body}</PopoverContent></Popover>;
}

export default UniversalIconPicker;
