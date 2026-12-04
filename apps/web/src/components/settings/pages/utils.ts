import { arrayMove } from "@dnd-kit/sortable";

export type GlanceableDefinition = {
  displayName?: string;
  description?: string;
  exampleProps?: Record<string, any>;
};

export type WidgetDefinition = {
  key: string;
  index?: number;
  integrationId?: string;
  sdkInstanceId?: string;
  sdkContributionId?: string;
  sdkConfigSchema?: Record<string, unknown>;
  data?: {
    input?: Record<string, any>;
  };
  name?: string;
  description?: string;
  template?: string;
  properties?: Record<string, any>;
  input?: Record<string, any>;
  preview?: {
    template?: string;
    properties?: Record<string, any>;
  };
};

export type TemplateId = "main" | "modern" | "left-middle" | "right-middle";
export type ColumnName = "left" | "middle" | "right";
export type GlanceableSide = "left" | "right";
export type GlanceableSelection = { id: string; type: string };
export type ClockGlanceableSelection = Record<GlanceableSide, GlanceableSelection[]>;
export type ClockGlanceableIntervals = Record<GlanceableSide, number>;
export const DEFAULT_GLANCEABLE_CAROUSEL_INTERVAL = 5;

export type GlanceableCatalogItem = {
  type: string;
  name: string;
  appName?: string;
  exampleProps: Record<string, any>;
  properties?: Record<string, any>;
  sdkInstanceId?: string;
  sdkContributionId?: string;
  sdkConfigSchema?: Record<string, unknown>;
};

const LOCAL_GLANCEABLE_TYPES = new Set([
  "date",
  "greeting",
  "local-timezone",
  "world-clock",
  "progress",
  "day-progress",
  "week-progress",
  "month-progress",
  "year-progress",
  "latest-activities",
]);

const PROGRESS_GLANCEABLE_ALIASES = new Set([
  "progress",
  "day-progress",
  "week-progress",
  "month-progress",
  "year-progress",
]);

export type ColumnWidget = {
  id: string;
  type: string;
  configKey?: string;
  index?: number;
  properties: Record<string, any>;
  input?: Record<string, any>;
};

export type WidgetCatalogItem = {
  category: string;
  key: string;
  integrationId?: string;
  index?: number;
  name: string;
  description: string;
  preview: {
    template?: string;
    properties?: Record<string, any>;
  };
  properties: Record<string, any>;
  input?: Record<string, any>;
  sdkInstanceId?: string;
  sdkContributionId?: string;
  sdkConfigSchema?: Record<string, unknown>;
};

function sortByIndex<T extends { index?: number }>(items: T[]) {
  return [...items]
    .map((item, position) => ({ item, position }))
    .sort((left, right) => {
      const leftIndex = typeof left.item.index === "number" && Number.isFinite(left.item.index)
        ? left.item.index
        : Number.MAX_SAFE_INTEGER;
      const rightIndex = typeof right.item.index === "number" && Number.isFinite(right.item.index)
        ? right.item.index
        : Number.MAX_SAFE_INTEGER;

      if (leftIndex !== rightIndex) return leftIndex - rightIndex;
      return left.position - right.position;
    })
    .map(({ item }) => item);
}

function normalizeWidgetConfig(config: unknown) {
  const record = config && typeof config === "object" && !Array.isArray(config)
    ? (config as Record<string, any>)
    : {};
  const index = typeof record.index === "number" && Number.isFinite(record.index)
    ? record.index
    : undefined;
  const input = record.input && typeof record.input === "object"
    ? (record.input as Record<string, any>)
    : record.data?.input && typeof record.data.input === "object"
      ? (record.data.input as Record<string, any>)
      : undefined;
  const properties = record.properties && typeof record.properties === "object"
    ? { ...(record.properties as Record<string, any>) }
    : Object.fromEntries(
        Object.entries(record).filter(([key]) => ![
          "id",
          "type",
          "key",
          "index",
          "name",
          "description",
          "template",
          "preview",
          "input",
          "data",
          "properties",
          "category",
          "slug",
        ].includes(key)),
      );

  return { index, input, properties };
}

function normalizeProgressKey(key: unknown) {
  const value = String(key ?? "").trim();
  return PROGRESS_GLANCEABLE_ALIASES.has(value) ? "progress" : value;
}

export const TEMPLATE_OPTIONS: Array<{ id: TemplateId; label: string }> = [
  { id: "main", label: "Default" },
  { id: "modern", label: "Modern" },
  { id: "left-middle", label: "Left Sidebar" },
];

export const COLUMN_LABELS: Record<ColumnName, string> = {
  left: "Left",
  middle: "Middle",
  right: "Right",
};

export const EMPTY_COLUMNS: Record<ColumnName, ColumnWidget[]> = {
  left: [],
  middle: [],
  right: [],
};

export function createWidgetId() {
  return Math.random().toString(36).slice(2, 12);
}

function splitWidgetConfigKey(key: string) {
  const separatorIndex = key.indexOf("#");
  if (separatorIndex <= 0 || separatorIndex === key.length - 1) {
    return { configKey: key, type: key };
  }

  return {
    configKey: key,
    type: key.slice(separatorIndex + 1),
  };
}

export function flattenWidgetCatalog(widgetsData: Record<string, WidgetDefinition[]>) {
  return Object.entries(widgetsData).flatMap(([category, widgets]) =>
    sortByIndex(widgets).map((widget) => ({
      category,
      key: widget.key,
      integrationId: (widget as WidgetDefinition & { integrationId?: string }).integrationId,
      sdkInstanceId: widget.sdkInstanceId,
      sdkContributionId: widget.sdkContributionId,
      sdkConfigSchema: widget.sdkConfigSchema,
      index: widget.index,
      name: widget.name ?? widget.key,
      description: widget.description ?? "",
      preview: widget.preview ?? {},
      properties: widget.properties ?? {},
      input:
        widget.input && typeof widget.input === "object"
          ? (widget.input as Record<string, any>)
          : widget.data?.input && typeof widget.data.input === "object"
            ? (widget.data.input as Record<string, any>)
            : undefined,
    }))
  );
}

export function inferTemplateFromColumns(
  columns: Record<string, any> | undefined,
): TemplateId {
  const hasLeft = !!columns?.left;
  const hasRight = !!columns?.right;

  if (hasLeft && hasRight) return "main";
  if (hasLeft) return "left-middle";
  if (hasRight) return "right-middle";
  return "main";
}

export function enabledColumnsFromTemplate(template: TemplateId): ColumnName[] {
  if (template === "modern") return ["middle"];
  if (template === "left-middle") return ["left", "middle"];
  if (template === "right-middle") return ["middle", "right"];
  return ["left", "middle", "right"];
}

export function hasEditableWidgetData(widget: ColumnWidget, catalogItem?: WidgetCatalogItem) {
  // Prefer checking the widget definition from the catalog for editable input fields.
  if (catalogItem?.key == "main-clock") return false
  else if (catalogItem) {
    const defInput = (catalogItem.input ?? (catalogItem as any).data?.input) as
      | Record<string, any>
      | undefined;

    if (defInput && typeof defInput === "object") {
      return Object.keys(defInput).length > 0;
    }
  }

  // Fallback to the instance's input if no catalog definition is present.
  const input = widget.input;
  if (!input || typeof input !== "object") {
    return false;
  }

  return Object.keys(input).length > 0;
}

export function normalizeColumns(config: any): Record<ColumnName, ColumnWidget[]> {
  const columns = config?.columns;
  if (columns && typeof columns === "object") {
    const normalizeColumnEntries = (columnEntries: Record<string, any> | undefined) =>
      sortByIndex(Object.entries(columnEntries ?? {}).map(([key, cfg]) => {
        const { configKey, type } = splitWidgetConfigKey(key);
        const normalized = normalizeWidgetConfig(cfg);
        return {
          configKey,
          type,
          index: normalized.index,
          properties: normalized.properties,
          input: normalized.input,
        };
      })).map((entry) => ({
        id: createWidgetId(),
        type: entry.type,
        configKey: entry.configKey,
        index: entry.index,
        properties: entry.properties,
        input: entry.input,
      }));

    return {
      left: normalizeColumnEntries(columns.left),
      middle: normalizeColumnEntries(columns.middle),
      right: normalizeColumnEntries(columns.right),
    };
  }

  const widgetsColumns = Array.isArray(config?.widgets) ? config.widgets : [[], [], []];
  return {
    left: sortByIndex((widgetsColumns[0] ?? []).map((widget: any) => {
      const normalized = normalizeWidgetConfig(widget);
      return {
        id: widget?.id ?? createWidgetId(),
        type: widget?.type ?? "placeholder",
        configKey: typeof widget?.configKey === "string" ? widget.configKey : undefined,
        index: normalized.index,
        properties: normalized.properties,
        input: normalized.input,
      };
    })),
    middle: sortByIndex((widgetsColumns[1] ?? []).map((widget: any) => {
      const normalized = normalizeWidgetConfig(widget);
      return {
        id: widget?.id ?? createWidgetId(),
        type: widget?.type ?? "placeholder",
        configKey: typeof widget?.configKey === "string" ? widget.configKey : undefined,
        index: normalized.index,
        properties: normalized.properties,
        input: normalized.input,
      };
    })),
    right: sortByIndex((widgetsColumns[2] ?? []).map((widget: any) => {
      const normalized = normalizeWidgetConfig(widget);
      return {
        id: widget?.id ?? createWidgetId(),
        type: widget?.type ?? "placeholder",
        configKey: typeof widget?.configKey === "string" ? widget.configKey : undefined,
        index: normalized.index,
        properties: normalized.properties,
        input: normalized.input,
      };
    })),
  };
}

export function findMainClock(columns: Record<ColumnName, ColumnWidget[]>) {
  return columns.middle.find((widget) => widget.type === "main-clock");
}

export function readClockGlanceables(
  columns: Record<ColumnName, ColumnWidget[]>,
  fallbackGlanceables: any[],
  catalogGlanceables: GlanceableCatalogItem[] = [],
) {
  const mainClock = findMainClock(columns);
  const overrides = mainClock?.properties?.glanceables &&
      typeof mainClock.properties.glanceables === "object"
    ? (mainClock.properties.glanceables as Record<string, any>)
    : undefined;
  const slots = overrides?.slots as Partial<Record<GlanceableSide, Array<{ type?: string; params?: Record<string, any> }>>> | undefined;
  const intervals = overrides?.intervals as Partial<Record<GlanceableSide, unknown>> | undefined;
  const carouselIntervals = Object.fromEntries((["left", "right"] as GlanceableSide[]).map((side) => {
    const interval = Number(intervals?.[side]);
    return [side, Number.isFinite(interval) && interval >= 1 ? interval : DEFAULT_GLANCEABLE_CAROUSEL_INTERVAL];
  })) as ClockGlanceableIntervals;

  if (slots) {
    const map: Record<string, any> = {};
    const selected = Object.fromEntries((["left", "right"] as GlanceableSide[]).map((side) => [
      side,
      (Array.isArray(slots[side]) ? slots[side] : []).flatMap((entry, index) => {
        const type = normalizeProgressKey(entry?.type);
        if (!type) return [];
        const id = `${side}-${index}`;
        map[id] = entry?.params ?? {};
        return [{ id, type }];
      }),
    ])) as ClockGlanceableSelection;
    return { selected, map, intervals: carouselIntervals };
  }

  const fallbackTypes = [
    ...fallbackGlanceables,
    ...catalogGlanceables,
  ]
    .map((entry) => entry?.type)
    .map((entry) => normalizeProgressKey(entry))
    .filter((entry: unknown): entry is string => typeof entry === "string");

  const overrideEntries = overrides ? Object.entries(overrides) : [];
  const selectedFromOverrides = overrideEntries.map(([key]) => normalizeProgressKey(key));
  const left = selectedFromOverrides[0] ?? fallbackTypes[0] ?? "";
  const right = selectedFromOverrides[1] ?? fallbackTypes[1] ?? fallbackTypes[0] ?? "";

  const map: Record<string, any> = {};
  if (overrideEntries.length > 0) {
    if (left) map[left] = overrideEntries[0]?.[1] ?? null;
    if (right) map[right] = overrideEntries[1]?.[1] ?? null;
  } else {
    map[left] = null;
    map[right] = null;
  }

  return {
    selected: {
      left: left ? [{ id: "left-0", type: left }] : [],
      right: right ? [{ id: "right-0", type: right }] : [],
    } as ClockGlanceableSelection,
    map,
    intervals: carouselIntervals,
  };
}

export function getDefaultGlanceableSelection(catalogGlanceables: GlanceableCatalogItem[]) {
  const fallbackTypes = catalogGlanceables
    .map((entry) => entry?.type)
    .filter((entry): entry is string => typeof entry === "string");

  return {
    left: fallbackTypes[0] ? [{ id: "left-0", type: fallbackTypes[0] }] : [],
    right: fallbackTypes[1] || fallbackTypes[0]
      ? [{ id: "right-0", type: fallbackTypes[1] ?? fallbackTypes[0] }]
      : [],
  } satisfies ClockGlanceableSelection;
}

export function moveItem(
  columns: Record<ColumnName, ColumnWidget[]>,
  activeId: string,
  overId: string,
  overColumn: ColumnName,
  overIndex?: number,
) {
  const findLocation = (widgetId: string) => {
    for (const column of Object.keys(columns) as ColumnName[]) {
      const index = columns[column].findIndex((item) => item.id === widgetId);
      if (index !== -1) {
        return { column, index };
      }
    }
    return null;
  };

  const activeLocation = findLocation(activeId);
  if (!activeLocation) return columns;

  const isColumnSentinel = overId.startsWith("column:");
  const overWidgetLocation = isColumnSentinel ? null : findLocation(overId);
  const targetColumn = overWidgetLocation?.column ?? overColumn;
  const targetIndex = overIndex ?? overWidgetLocation?.index ?? columns[targetColumn].length;

  if (activeLocation.column === targetColumn) {
    return {
      ...columns,
      [targetColumn]: arrayMove(
        columns[targetColumn],
        activeLocation.index,
        targetIndex,
      ),
    };
  }

  const next = {
    left: [...columns.left],
    middle: [...columns.middle],
    right: [...columns.right],
  };

  const [moved] = next[activeLocation.column].splice(activeLocation.index, 1);
  if (!moved) return columns;

  const adjustedTargetIndex =
    activeLocation.index < targetIndex && activeLocation.column === targetColumn
      ? targetIndex - 1
      : targetIndex;

  next[targetColumn].splice(adjustedTargetIndex, 0, moved);
  return next;
}

export function buildPageConfigPatch(
  template: TemplateId,
  columns: Record<ColumnName, ColumnWidget[]>,
  clockSelection: ClockGlanceableSelection,
  clockGlanceables: Record<string, any>,
  clockGlanceableIntervals: ClockGlanceableIntervals,
  clockStyle: Record<string, any>,
  glanceableCatalog?: GlanceableCatalogItem[],
) {
  const nextColumnsObject: Record<string, Record<string, any>> = {};
  const templateColumns: ColumnName[] = template === "modern"
    ? ["left", "middle", "right"]
    : enabledColumnsFromTemplate(template);

  templateColumns.forEach((column) => {
    nextColumnsObject[column] = {};
    columns[column].forEach((widget, index) => {
      const widgetProps = { ...(widget.properties ?? {}) };

      if (widget.type === "main-clock") {
        widgetProps.glanceables = {
          slots: Object.fromEntries((["left", "right"] as GlanceableSide[]).map((side) => [
            side,
            clockSelection[side].map((selection) => ({
              type: resolveStoredGlanceableKey(selection.type, glanceableCatalog),
              params: clockGlanceables[selection.id] ?? {},
            })),
          ])),
          intervals: clockGlanceableIntervals,
        };
        widgetProps["clock-style"] = { ...clockStyle };
      }

      const widgetPayload = {
        ...widgetProps,
        ...(widget.input ?? {}),
      };

      nextColumnsObject[column][widget.configKey ?? widget.type] =
        Object.keys(widgetPayload).length > 0
          ? { index, ...widgetPayload }
          : { index };
    });
  });

  return {
    template,
    columns: nextColumnsObject
  };
}

function resolveStoredGlanceableKey(
  selectedKey: string,
  catalogGlanceables?: GlanceableCatalogItem[],
) {
  const trimmed = String(selectedKey ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.includes("#")) return trimmed;
  if (PROGRESS_GLANCEABLE_ALIASES.has(trimmed)) return "progress";
  if (LOCAL_GLANCEABLE_TYPES.has(trimmed)) return trimmed;
  if (!Array.isArray(catalogGlanceables) || catalogGlanceables.length === 0) {
    return trimmed;
  }

  const directMatch = catalogGlanceables.find((entry) => entry.type === trimmed);
  if (directMatch) return directMatch.type;

  const compositeMatch = catalogGlanceables.find((entry) => entry.type.endsWith(`#${trimmed}`));
  return compositeMatch?.type ?? trimmed;
}
