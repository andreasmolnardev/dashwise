import { useEffect, useMemo, useState } from "react";
import { LayoutGrid } from "lucide-react";
import useAuth from "@/context/useAuth";
import { getUserWidgetsAction } from "@/lib/apiClient";
import LinkDetailsForm from "@/components/settings/LinkDetailsForm";
import { COLUMN_LABELS, flattenWidgetCatalog, type ColumnName, type WidgetCatalogItem, type WidgetDefinition } from "@/components/settings/pages/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enabledColumns: ColumnName[];
  onAddWidget: (widget: WidgetCatalogItem, column: ColumnName) => void;
  onLinkSaved?: () => void;
};

export function AddToPageModal({ open, onOpenChange, enabledColumns, onAddWidget, onLinkSaved }: Props) {
  const { withAuth } = useAuth();
  const [widgets, setWidgets] = useState<WidgetCatalogItem[]>([]);
  const [query, setQuery] = useState("");
  const [column, setColumn] = useState<ColumnName>("middle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(false);
    void withAuth((auth) => getUserWidgetsAction(auth)).then((data) => {
      if (!cancelled) setWidgets(flattenWidgetCatalog((data ?? {}) as Record<string, WidgetDefinition[]>));
    }).catch(() => {
      if (!cancelled) setError(true);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [open, withAuth]);

  const groups = useMemo(() => {
    const result = new Map<string, WidgetCatalogItem[]>();
    const search = query.trim().toLowerCase();
    for (const widget of widgets) {
      const source = widget.category.startsWith("integration-")
        ? widget.category.slice("integration-".length).replace(/[-_]/g, " ")
        : "Built-in";
      if (search && !`${widget.name} ${widget.description} ${source}`.toLowerCase().includes(search)) continue;
      result.set(source, [...(result.get(source) ?? []), widget]);
    }
    return result;
  }, [widgets, query]);
  const selectedColumn = enabledColumns.includes(column) ? column : enabledColumns.includes("middle") ? "middle" : enabledColumns[0];

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="frosted max-h-[90vh] overflow-y-auto border-white/20 bg-black/35 backdrop-blur-md sm:max-w-2xl">
      <DialogHeader><DialogTitle>Add to page</DialogTitle></DialogHeader>
      <Tabs defaultValue="widget">
        <TabsList className="w-full"><TabsTrigger value="widget" className="flex-1">Widget</TabsTrigger><TabsTrigger value="link" className="flex-1">Link</TabsTrigger></TabsList>
        <TabsContent value="widget" className="space-y-4 pt-4">
          <div className="flex gap-2">
            <Input aria-label="Search widgets" placeholder="Search widgets" value={query} onChange={(event) => setQuery(event.target.value)} />
            {enabledColumns.length > 1 && <select aria-label="Widget column" className="rounded-md border border-white/20 bg-black/35 px-3 text-sm" value={selectedColumn} onChange={(event) => setColumn(event.target.value as ColumnName)}>{enabledColumns.map((name) => <option key={name} value={name}>{COLUMN_LABELS[name]}</option>)}</select>}
          </div>
          {loading ? <p className="text-sm text-white/60">Loading widgets…</p> : error ? <p role="alert" className="text-sm text-red-300">Could not load widgets.</p> : groups.size === 0 ? <p className="text-sm text-white/60">No widgets found.</p> : Array.from(groups, ([source, items]) => <section key={source} className="space-y-2"><h3 className="text-sm font-medium text-white/70">{source}</h3><div className="divide-y divide-white/10">{items.map((item) => <div key={`${item.category}:${item.integrationId ?? ""}:${item.key}`} className="flex items-center gap-3 py-3"><LayoutGrid aria-hidden="true" className="size-5 shrink-0 text-white/60" /><div className="min-w-0 flex-1"><p className="text-sm font-medium">{item.name}</p>{item.description && <p className="text-xs text-white/60">{item.description}</p>}</div><Button type="button" size="sm" variant="secondary" disabled={!selectedColumn} onClick={() => selectedColumn && onAddWidget(item, selectedColumn)}>Add</Button></div>)}</div></section>)}
        </TabsContent>
        <TabsContent value="link" className="pt-4"><LinkDetailsForm onClose={() => { onOpenChange(false); onLinkSaved?.(); }} /></TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>;
}
