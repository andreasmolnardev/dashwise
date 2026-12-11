import { useEffect, useState } from "react";
import WidgetPropertiesForm from "@dashwise/integrationskit/forms/WidgetPropertiesForm";
import SdkContributionConfigForm from "@/components/settings/integrations/SdkContributionConfigForm";
import { readClockGlanceables, type ClockGlanceableIntervals, type ClockGlanceableSelection, type ColumnWidget, type GlanceableCatalogItem, type GlanceableSide, type WidgetCatalogItem } from "@/components/settings/pages/utils";
import { EditGlanceablesView } from "@/components/settings/pages/EditGlanceablesView";
import ShortcutsPicker from "@/components/widgets/ShortcutsPicker";
import { useActivityPage } from "@/hooks/useActivities";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; widget: ColumnWidget | null; widgetDefinition?: WidgetCatalogItem; onSave: (updated: ColumnWidget) => void };

const linkViewTabStyle = {
  type: "select",
  label: "Link Group Tabs Style",
  default: "default",
  options: [
    { value: "default", label: "Default" },
    { value: "centered", label: "Centered" },
    { value: "sliding", label: "Sliding pill" },
  ],
};

const linkViewTileStyle = {
  type: "select", label: "Default Link Tile Style", default: "inherit",
  options: [
    { value: "inherit", label: "Use appearance setting" },
    { value: "default", label: "Default" },
    { value: "compact", label: "Compact" },
    { value: "icon-only", label: "Icon only" },
  ],
};

export function EditWidgetModal({ open, onOpenChange, widget, widgetDefinition, onSave }: Props) {
  const [input, setInput] = useState<Record<string, any>>({});
  const [maxHeight, setMaxHeight] = useState("");
  const catalog: GlanceableCatalogItem[] = [];
  const activities = useActivityPage({ page: 1, perPage: 100 });
  const [layout, setLayout] = useState<"default" | "compact">("default");
  const [maxActivities, setMaxActivities] = useState(3);
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [activityIds, setActivityIds] = useState<string[]>([]);
  const [fonts, setFonts] = useState<Array<{ name: string; path: string }>>([]);
  const [clockPart, setClockPart] = useState<GlanceableSide | "clock">("clock");
  const [selection, setSelection] = useState<ClockGlanceableSelection>({ left: [], right: [] });
  const [glanceables, setGlanceables] = useState<Record<string, any>>({});
  const [intervals, setIntervals] = useState<ClockGlanceableIntervals>({ left: 5, right: 5 });
  const [clockStyle, setClockStyle] = useState<Record<string, any>>({});
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open || !widget) return;
    setInput({ ...(widget.type === "link-view" ? { tabStyle: widget.properties?.tabStyle, linkTileStyle: widget.properties?.linkTileStyle } : {}), ...(widget.input ?? {}) });
    setMaxHeight(String(widget.properties?.max_widget_height ?? ""));
    setError(null);
    setClockPart("clock");
    setLayout(widget.properties?.layout === "compact" ? "compact" : "default");
    const maximum = Number(widget.properties?.maxActivities);
    setMaxActivities(Number.isFinite(maximum) && maximum >= 1 ? Math.min(6, Math.floor(maximum)) : 3);
    const overrides = widget.properties?.activityOverrides;
    setOverrideEnabled(Array.isArray(overrides));
    setActivityIds(Array.isArray(overrides) ? overrides.filter((id: unknown): id is string => typeof id === "string") : []);
    const clock = readClockGlanceables({ left: [], middle: [widget], right: [] }, []);
    setSelection(clock.selected);
    setGlanceables(clock.map);
    setIntervals(clock.intervals);
    setClockStyle({ ...(widget.properties?.["clock-style"] ?? {}) });
  }, [open, widget, widgetDefinition]);
  useEffect(() => {
    if (!open || widget?.type !== "main-clock") return;
    let cancelled = false;
    void fetch("/fonts/index.json").then((response) => response.json()).then((data) => {
      if (!cancelled && Array.isArray(data)) setFonts([{ name: "Default", path: "" }, ...data]);
    }).catch(() => { if (!cancelled) setFonts([{ name: "Default", path: "" }]); });
    return () => { cancelled = true; };
  }, [open, widget?.type]);

  const save = () => {
    if (!widget || error) return;
    const properties = { ...widget.properties };
    if (maxHeight.trim()) properties.max_widget_height = maxHeight.trim();
    else delete properties.max_widget_height;
    if (widget.type === "main-clock") {
      properties["clock-style"] = clockStyle;
      properties.layout = layout;
      properties.maxActivities = maxActivities;
      if (overrideEnabled) properties.activityOverrides = activityIds;
      else delete properties.activityOverrides;
    }
    onSave({ ...widget, properties, input: Object.keys(input).length ? input : undefined });
    onOpenChange(false);
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="frosted max-h-[90vh] overflow-y-auto border-white/20 bg-black/35 backdrop-blur-md sm:max-w-xl">
      <DialogHeader><DialogTitle>{widget?.type === "main-clock" ? "Edit Clock" : `Edit ${widgetDefinition?.name ?? "widget"}`}</DialogTitle></DialogHeader>
      {widget && <div className="space-y-4">
        <div className="space-y-2"><Label htmlFor="widget-max-height">Maximum height</Label><Input id="widget-max-height" value={maxHeight} onChange={(event) => setMaxHeight(event.target.value)} placeholder="For example, 400px" /></div>
        {widget.type === "main-clock" && <>
          <EditGlanceablesView titleOverride="Clock appearance" hasMainClock glanceablesCatalog={catalog} selectedClockPart={clockPart} clockSelection={selection} setClockSelection={setSelection} clockGlanceables={glanceables} setClockGlanceables={setGlanceables} clockGlanceableIntervals={intervals} setClockGlanceableIntervals={setIntervals} clockStyle={clockStyle} setClockStyle={setClockStyle} fonts={fonts} />
          <div className="space-y-2"><Label htmlFor="clock-layout">Layout</Label><select id="clock-layout" className="w-full rounded-md border border-white/20 bg-black/35 p-2" value={layout} onChange={(event) => setLayout(event.target.value === "compact" ? "compact" : "default")}><option value="default">Default</option><option value="compact">Compact</option></select><p className="text-sm text-white/60">{layout === "default" ? "Centered clock with activities underneath" : "Compact clock layout"}</p></div>
          <div className="space-y-2"><Label htmlFor="clock-max-activities">Max activities</Label><Input id="clock-max-activities" type="number" min={1} max={6} value={maxActivities} onChange={(event) => setMaxActivities(Math.max(1, Math.min(6, Number(event.target.value) || 1)))} /></div>
          <div className="space-y-3"><h3 className="font-medium">Activities override</h3><div className="flex items-center gap-2"><Checkbox id="clock-activity-override" checked={overrideEnabled} onCheckedChange={(checked) => setOverrideEnabled(checked === true)} /><Label htmlFor="clock-activity-override">Choose activities for this clock</Label></div>
            {overrideEnabled && <div className="space-y-2">{activities.isLoading ? <p className="text-sm text-white/60">Loading activities…</p> : activities.isError ? <p className="text-sm text-red-300">Could not load activities.</p> : !activities.data?.items.length ? <p className="text-sm text-white/60">No activities are currently available.</p> : activities.data.items.map((activity) => <div key={activity.id} className="flex items-center gap-2"><Checkbox id={`clock-activity-${activity.id}`} checked={activityIds.includes(activity.id)} onCheckedChange={(checked) => setActivityIds((current) => checked === true ? [...current, activity.id] : current.filter((id) => id !== activity.id))} /><Label htmlFor={`clock-activity-${activity.id}`}>{activity.title}</Label></div>)}</div>}
          </div>
        </>}
        {widget.type === "shortcuts" ? <ShortcutsPicker value={Array.isArray(input.shortcutIds) ? input.shortcutIds : []} onChange={(shortcutIds) => setInput({ ...input, shortcutIds })} /> : widget.type === "main-clock" ? null : widgetDefinition?.sdkInstanceId && widgetDefinition.sdkConfigSchema ? <SdkContributionConfigForm instanceId={widgetDefinition.sdkInstanceId} schema={widgetDefinition.sdkConfigSchema} value={input} onChange={setInput} /> : <WidgetPropertiesForm idPrefix={`widget-input-${widget.id}`} schema={widget.type === "link-view" ? { ...widgetDefinition?.input, tabStyle: linkViewTabStyle, linkTileStyle: linkViewTileStyle } : widgetDefinition?.input ?? widget.input ?? {}} value={input} onChange={setInput} onError={setError} error={error} emptyMessage="No input properties for this widget." />}
      </div>}
      <DialogFooter><Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="button" disabled={!widget || !!error} onClick={save}>Save</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
