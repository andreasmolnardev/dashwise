import { useEffect, useState } from "react";
import WidgetPropertiesForm from "@dashwise/integrationskit/forms/WidgetPropertiesForm";
import SdkContributionConfigForm from "@/components/settings/integrations/SdkContributionConfigForm";
import { buildPageConfigPatch, readClockGlanceables, type ClockGlanceableIntervals, type ClockGlanceableSelection, type ColumnWidget, type GlanceableCatalogItem, type GlanceableSide, type WidgetCatalogItem } from "@/components/settings/pages/utils";
import { EditGlanceablesView } from "@/components/settings/pages/EditGlanceablesView";
import ShortcutsPicker from "@/components/widgets/ShortcutsPicker";
import useAuth from "@/context/useAuth";
import { getUserGlanceableAction } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; widget: ColumnWidget | null; widgetDefinition?: WidgetCatalogItem; onSave: (updated: ColumnWidget) => void };

export function EditWidgetModal({ open, onOpenChange, widget, widgetDefinition, onSave }: Props) {
  const [input, setInput] = useState<Record<string, any>>({});
  const [maxHeight, setMaxHeight] = useState("");
  const { withAuth } = useAuth();
  const [catalog, setCatalog] = useState<GlanceableCatalogItem[]>([]);
  const [fonts, setFonts] = useState<Array<{ name: string; path: string }>>([]);
  const [clockPart, setClockPart] = useState<GlanceableSide | "clock">("clock");
  const [selection, setSelection] = useState<ClockGlanceableSelection>({ left: [], right: [] });
  const [glanceables, setGlanceables] = useState<Record<string, any>>({});
  const [intervals, setIntervals] = useState<ClockGlanceableIntervals>({ left: 5, right: 5 });
  const [clockStyle, setClockStyle] = useState<Record<string, any>>({});
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open || !widget) return;
    setInput({ ...(widget.input ?? {}) });
    setMaxHeight(String(widget.properties?.max_widget_height ?? ""));
    setError(null);
    setClockPart("clock");
    const clock = readClockGlanceables({ left: [], middle: [widget], right: [] }, []);
    setSelection(clock.selected);
    setGlanceables(clock.map);
    setIntervals(clock.intervals);
    setClockStyle({ ...(widget.properties?.["clock-style"] ?? {}) });
  }, [open, widget, widgetDefinition]);
  useEffect(() => {
    if (!open || widget?.type !== "main-clock") return;
    let cancelled = false;
    void withAuth((auth) => getUserGlanceableAction(auth)).then((data) => {
      if (!cancelled && Array.isArray(data)) setCatalog(data.map((entry: any) => ({ ...entry, type: String(entry.type ?? ""), name: String(entry.displayName ?? entry.name ?? entry.type ?? "Glanceable"), exampleProps: entry.exampleProps ?? {} })));
    }).catch(() => { if (!cancelled) setCatalog([]); });
    void fetch("/fonts/index.json").then((response) => response.json()).then((data) => {
      if (!cancelled && Array.isArray(data)) setFonts([{ name: "Default", path: "" }, ...data]);
    }).catch(() => { if (!cancelled) setFonts([{ name: "Default", path: "" }]); });
    return () => { cancelled = true; };
  }, [open, widget?.type, withAuth]);

  const save = () => {
    if (!widget || error) return;
    const properties = { ...widget.properties };
    if (maxHeight.trim()) properties.max_widget_height = maxHeight.trim();
    else delete properties.max_widget_height;
    if (widget.type === "main-clock") {
      const patch = buildPageConfigPatch("main", { left: [], middle: [widget], right: [] }, selection, glanceables, intervals, clockStyle, catalog);
      const clock = patch.columns?.middle?.[widget.configKey ?? widget.type];
      if (clock) {
        properties.glanceables = clock.glanceables;
        properties["clock-style"] = clock["clock-style"];
      }
    }
    onSave({ ...widget, properties, input: Object.keys(input).length ? input : undefined });
    onOpenChange(false);
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="frosted max-h-[90vh] overflow-y-auto border-white/20 bg-black/35 backdrop-blur-md sm:max-w-xl">
      <DialogHeader><DialogTitle>Edit {widgetDefinition?.name ?? "widget"}</DialogTitle></DialogHeader>
      {widget && <div className="space-y-4">
        <div className="space-y-2"><Label htmlFor="widget-max-height">Maximum height</Label><Input id="widget-max-height" value={maxHeight} onChange={(event) => setMaxHeight(event.target.value)} placeholder="For example, 400px" /></div>
        {widget.type === "main-clock" && <><div className="flex gap-2">{(["clock", "left", "right"] as const).map((part) => <Button key={part} type="button" size="sm" variant={clockPart === part ? "default" : "secondary"} onClick={() => setClockPart(part)}>{part === "clock" ? "Clock" : `${part} glanceables`}</Button>)}</div><EditGlanceablesView hasMainClock glanceablesCatalog={catalog} selectedClockPart={clockPart} clockSelection={selection} setClockSelection={setSelection} clockGlanceables={glanceables} setClockGlanceables={setGlanceables} clockGlanceableIntervals={intervals} setClockGlanceableIntervals={setIntervals} clockStyle={clockStyle} setClockStyle={setClockStyle} fonts={fonts} /></>}
        {widget.type === "shortcuts" ? <ShortcutsPicker value={Array.isArray(input.shortcutIds) ? input.shortcutIds : []} onChange={(shortcutIds) => setInput({ ...input, shortcutIds })} /> : widget.type === "main-clock" ? null : widgetDefinition?.sdkInstanceId && widgetDefinition.sdkConfigSchema ? <SdkContributionConfigForm instanceId={widgetDefinition.sdkInstanceId} schema={widgetDefinition.sdkConfigSchema} value={input} onChange={setInput} /> : <WidgetPropertiesForm idPrefix={`widget-input-${widget.id}`} schema={widgetDefinition?.input ?? widget.input ?? {}} value={input} onChange={setInput} onError={setError} error={error} emptyMessage="No input properties for this widget." />}
      </div>}
      <DialogFooter><Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="button" disabled={!widget || !!error} onClick={save}>Save</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
