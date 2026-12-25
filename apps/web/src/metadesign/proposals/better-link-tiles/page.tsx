import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { RotateCcw, Settings } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { MaterialSymbolsIcon, SlidingPillTabs } from "@dashwise/ui";
import TabSwitcher from "@/components/common/TabSwitcher";
import { LinkTile } from "@/components/widgets/LinkView";
import { ShowcaseFrame, ShowcaseSegmentedControl } from "../../components/ShowcaseFrame";

const LinkDetailsForm = lazy(() => import("@/components/settings/LinkDetailsForm"));
import {
  BETTER_LINK_FOLDERS_FIXTURES,
  BETTER_LINK_GROUP_META,
  BETTER_LINK_GROUPS,
  BETTER_LINK_TILES_FIXTURES,
  BETTER_LINK_TILES_MONITORING,
} from "./fixtures";
import {
  DEFAULT_TILE_PROPOSAL_CONFIG,
  LinkFolderVariantB,
  LinkTileVariantB,
  type FolderSizeMode,
  type LinkTileProposalConfig,
} from "./variant-b";

type TileStyle = "compact" | "default" | "icon-only";
type ViewMode = "before" | "after" | "compare";
type GroupTabStyle =
  | "sliding-pill"
  | "secondary-pill"
  | "tab-switcher"
  | "underline"
  | "icon-only"
  | "hidden";
type GroupTabContent = "label" | "icon-label";
type GroupIconKind = "symbol" | "emoji";
type CarouselDirection = "horizontal" | "vertical";

interface LinkViewProposalConfig {
  groupTabStyle: GroupTabStyle;
  groupTabContent: GroupTabContent;
  groupIconKind: GroupIconKind;
  gridGapPx: number;
  carouselDirection: CarouselDirection;
  pageEditMode: boolean;
  threeRowsIconOnly: boolean;
}

const DEFAULT_VIEW_PROPOSAL_CONFIG: LinkViewProposalConfig = {
  groupTabStyle: "icon-only",
  groupTabContent: "icon-label",
  groupIconKind: "emoji",
  gridGapPx: 8,
  carouselDirection: "vertical",
  pageEditMode: false,
  threeRowsIconOnly: true,
};

const GROUP_ICON_KIND_OPTIONS: { value: GroupIconKind; label: string }[] = [
  { value: "symbol", label: "icons" },
  { value: "emoji", label: "emojis" },
];

const GROUP_TAB_CONTENT_OPTIONS: { value: GroupTabContent; label: string }[] = [
  { value: "label", label: "label" },
  { value: "icon-label", label: "icon + label" },
];

const CAROUSEL_DIRECTION_OPTIONS: { value: CarouselDirection; label: string }[] = [
  { value: "horizontal", label: "horizontal" },
  { value: "vertical", label: "vertical (right dots)" },
];

const GROUP_TAB_OPTIONS: { value: GroupTabStyle; label: string }[] = [
  { value: "sliding-pill", label: "pill" },
  { value: "secondary-pill", label: "secondary" },
  { value: "tab-switcher", label: "frosted" },
  { value: "underline", label: "underline" },
  { value: "icon-only", label: "icons" },
  { value: "hidden", label: "hidden" },
];

const VIEW_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: "before", label: "before" },
  { value: "after", label: "after" },
  { value: "compare", label: "compare" },
];

const STYLE_OPTIONS: { value: TileStyle; label: string }[] = [
  { value: "compact", label: "compact" },
  { value: "default", label: "default" },
  { value: "icon-only", label: "icon only" },
];

function CustomizeRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-neutral-50/60 px-3 py-2 dark:border-neutral-800/90 dark:bg-neutral-900/70">
      <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-300">{label}</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5">{children}</div>
    </div>
  );
}

function CustomizeLinksPanel({
  config,
  tileStyle,
  onChange,
  onReset,
}: {
  config: LinkTileProposalConfig;
  tileStyle: TileStyle;
  onChange: (patch: Partial<LinkTileProposalConfig>) => void;
  onReset: () => void;
}) {
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          customize links
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-500 transition-colors hover:text-neutral-900 dark:border-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          <RotateCcw className="h-3 w-3" />
          reset
        </button>
      </div>

      <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
        <CustomizeRow label="max lines">
          <Slider
            value={[config.maxLines]}
            min={1}
            max={3}
            step={1}
            onValueChange={([v]) => onChange({ maxLines: v })}
            className="max-w-28"
          />
          <span className="w-6 text-right font-mono text-xs tabular-nums">{config.maxLines}</span>
        </CustomizeRow>

        <CustomizeRow label="line width">
          <Slider
            value={[config.maxLineWidth]}
            min={6}
            max={16}
            step={0.2}
            onValueChange={([v]) => onChange({ maxLineWidth: Number(v.toFixed(1)) })}
            className="max-w-28"
          />
          <span className="w-8 text-right font-mono text-xs tabular-nums">
            {config.maxLineWidth.toFixed(1)}
          </span>
        </CustomizeRow>

        <CustomizeRow label="orphan tol.">
          <Slider
            value={[config.orphanTolerance]}
            min={0}
            max={3.5}
            step={0.15}
            onValueChange={([v]) => onChange({ orphanTolerance: Number(v.toFixed(2)) })}
            className="max-w-28"
          />
          <span className="w-8 text-right font-mono text-xs tabular-nums">
            {config.orphanTolerance.toFixed(1)}
          </span>
        </CustomizeRow>

        <CustomizeRow label="icon size">
          <Slider
            value={[config.iconSize]}
            min={20}
            max={56}
            step={2}
            onValueChange={([v]) => onChange({ iconSize: v })}
            className="max-w-28"
          />
          <span className="w-9 text-right font-mono text-xs tabular-nums">
            {config.iconSize}px
          </span>
        </CustomizeRow>

        <CustomizeRow label="folder icon">
          <Slider
            value={[config.folderIconSize]}
            min={14}
            max={36}
            step={1}
            onValueChange={([v]) => onChange({ folderIconSize: v })}
            className="max-w-28"
          />
          <span className="w-9 text-right font-mono text-xs tabular-nums">
            {config.folderIconSize}px
          </span>
        </CustomizeRow>

        <CustomizeRow label="radius">
          <Slider
            value={[config.radiusPx]}
            min={8}
            max={28}
            step={1}
            onValueChange={([v]) => onChange({ radiusPx: v })}
            className="max-w-28"
          />
          <span className="w-9 text-right font-mono text-xs tabular-nums">
            {config.radiusPx}px
          </span>
        </CustomizeRow>

        <CustomizeRow label="dot size">
          <Slider
            value={[config.dotSizePx]}
            min={8}
            max={16}
            step={1}
            onValueChange={([v]) => onChange({ dotSizePx: v })}
            className="max-w-28"
          />
          <span className="w-9 text-right font-mono text-xs tabular-nums">
            {config.dotSizePx}px
          </span>
        </CustomizeRow>

        <CustomizeRow label="dot inset">
          <Slider
            value={[config.dotInsetPx]}
            min={-6}
            max={10}
            step={1}
            onValueChange={([v]) => onChange({ dotInsetPx: v })}
            className="max-w-28"
          />
          <span className="w-9 text-right font-mono text-xs tabular-nums">
            {config.dotInsetPx}px
          </span>
        </CustomizeRow>

        <CustomizeRow label="show label">
          <Switch
            checked={config.showLabel}
            onCheckedChange={(checked) => onChange({ showLabel: checked })}
          />
        </CustomizeRow>

        <CustomizeRow label="status dot">
          <Switch
            checked={config.showStatusDot}
            onCheckedChange={(checked) => onChange({ showStatusDot: checked })}
          />
        </CustomizeRow>

        <CustomizeRow label="folder box">
          <Switch
            checked={config.folderContainer}
            onCheckedChange={(checked) => onChange({ folderContainer: checked })}
          />
        </CustomizeRow>

        {tileStyle !== "default" && (
          <>
            <CustomizeRow label="folder size">
              <ShowcaseSegmentedControl
                label="Folder size"
                value={config.folderSize}
                onValueChange={(value) => onChange({ folderSize: value })}
                options={[
                  { value: "normal", label: "1×1" },
                  { value: "wide", label: "wide" },
                  { value: "big", label: "2×2" },
                ]}
              />
            </CustomizeRow>

            <CustomizeRow label="folder width">
              <Slider
                value={[config.folderExpandedWidth]}
                min={120}
                max={200}
                step={4}
                onValueChange={([v]) => onChange({ folderExpandedWidth: v })}
                className="max-w-28"
              />
              <span className="w-10 text-right font-mono text-xs tabular-nums">
                {config.folderExpandedWidth}px
              </span>
            </CustomizeRow>

            <CustomizeRow label="folder height">
              <Slider
                value={[config.folderExpandedHeight]}
                min={120}
                max={220}
                step={4}
                onValueChange={([v]) => onChange({ folderExpandedHeight: v })}
                className="max-w-28"
              />
              <span className="w-10 text-right font-mono text-xs tabular-nums">
                {config.folderExpandedHeight}px
              </span>
            </CustomizeRow>
          </>
        )}
      </div>
    </section>
  );
}

function CustomizeLinkViewPanel({
  viewConfig,
  onChange,
  onReset,
}: {
  viewConfig: LinkViewProposalConfig;
  onChange: (patch: Partial<LinkViewProposalConfig>) => void;
  onReset: () => void;
}) {
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          customize link view
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-500 transition-colors hover:text-neutral-900 dark:border-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          <RotateCcw className="h-3 w-3" />
          reset
        </button>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <CustomizeRow label="group tabs">
          <ShowcaseSegmentedControl
            label="Group tab style"
            value={viewConfig.groupTabStyle}
            onValueChange={(value) => onChange({ groupTabStyle: value })}
            options={GROUP_TAB_OPTIONS}
          />
        </CustomizeRow>

        {viewConfig.groupTabStyle !== "hidden" && viewConfig.groupTabStyle !== "icon-only" && (
          <CustomizeRow label="tab content">
            <ShowcaseSegmentedControl
              label="Group tab content"
              value={viewConfig.groupTabContent}
              onValueChange={(value) => onChange({ groupTabContent: value })}
              options={GROUP_TAB_CONTENT_OPTIONS}
            />
          </CustomizeRow>
        )}

        {viewConfig.groupTabStyle !== "hidden" &&
          (viewConfig.groupTabStyle === "icon-only" || viewConfig.groupTabContent === "icon-label") && (
            <CustomizeRow label="icon style">
              <ShowcaseSegmentedControl
                label="Group icon style"
                value={viewConfig.groupIconKind}
                onValueChange={(value) => onChange({ groupIconKind: value })}
                options={GROUP_ICON_KIND_OPTIONS}
              />
            </CustomizeRow>
          )}

        <CustomizeRow label="grid gap">
          <Slider
            value={[viewConfig.gridGapPx]}
            min={8}
            max={32}
            step={2}
            onValueChange={([v]) => onChange({ gridGapPx: v })}
            className="max-w-28"
          />
          <span className="w-10 text-right font-mono text-xs tabular-nums">
            {viewConfig.gridGapPx}px
          </span>
        </CustomizeRow>

        <CustomizeRow label="carousel">
          <ShowcaseSegmentedControl
            label="Carousel orientation"
            value={viewConfig.carouselDirection}
            onValueChange={(value) => onChange({ carouselDirection: value })}
            options={CAROUSEL_DIRECTION_OPTIONS}
          />
        </CustomizeRow>

        <CustomizeRow label="edit mode">
          <Switch
            checked={viewConfig.pageEditMode}
            onCheckedChange={(checked) => onChange({ pageEditMode: checked })}
          />
        </CustomizeRow>

        <CustomizeRow label="3-row icon stack">
          <Switch
            checked={viewConfig.threeRowsIconOnly}
            onCheckedChange={(checked) => onChange({ threeRowsIconOnly: checked })}
          />
        </CustomizeRow>
      </div>
    </section>
  );
}

function BeforeGrid({ tileStyle }: { tileStyle: TileStyle }) {
  const gridClass =
    tileStyle === "default"
      ? "grid grid-cols-[repeat(auto-fill,160px)] justify-center gap-4"
      : "flex flex-wrap items-start justify-center gap-6";

  return (
    <div className={gridClass}>
      {BETTER_LINK_TILES_FIXTURES.map((item, i) => (
        <div
          key={item.link.id}
          className={
            tileStyle === "default"
              ? "flex w-full max-w-[160px] flex-col items-center gap-1.5"
              : "flex flex-col items-center gap-1.5"
          }
        >
          <LinkTile
            link={item.link}
            style={tileStyle}
            itemIdx={i}
            monitoringDetails={BETTER_LINK_TILES_MONITORING}
            setEditingLink={() => {}}
            navigate={() => {}}
          />
        </div>
      ))}
    </div>
  );
}

function AfterGrid({
  tileStyle,
  onChangeTileStyle,
  config,
  viewConfig,
  onChangeViewConfig,
}: {
  tileStyle: TileStyle;
  onChangeTileStyle: (next: TileStyle) => void;
  config: LinkTileProposalConfig;
  viewConfig: LinkViewProposalConfig;
  onChangeViewConfig: (patch: Partial<LinkViewProposalConfig>) => void;
}) {
  const [tabSettingsOpen, setTabSettingsOpen] = useState(false);
  const [groupOrder, setGroupOrder] = useState<Array<(typeof BETTER_LINK_GROUPS)[number]>>(() => [
    ...BETTER_LINK_GROUPS,
  ]);
  const [groupMetaState, setGroupMetaState] = useState<
    Record<string, { label: string; description: string; icon: string; emoji: string }>
  >(() =>
    Object.fromEntries(
      BETTER_LINK_GROUPS.map((g) => [g, { ...BETTER_LINK_GROUP_META[g], description: "" }]),
    ),
  );
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editGroupLabel, setEditGroupLabel] = useState("");
  const [editGroupDesc, setEditGroupDesc] = useState("");
  const [editGroupIcon, setEditGroupIcon] = useState("");
  const [editGroupEmoji, setEditGroupEmoji] = useState("");
  const [draggedGroupTab, setDraggedGroupTab] = useState<string | null>(null);
  const [activeGroup, setActiveGroup] = useState<string>("All");
  const [carouselPage, setCarouselPage] = useState<number>(0);
  const [linksState, setLinksState] = useState(() => BETTER_LINK_TILES_FIXTURES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hiddenLabelIds, setHiddenLabelIds] = useState<Record<string, boolean>>({});
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverZone, setDragOverZone] = useState<"prev" | "next" | null>(null);
  const [dragOverGroup, setDragOverGroup] = useState<string | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const [folderSizeOverrides, setFolderSizeOverrides] = useState<Record<string, FolderSizeMode>>({});
  const [tileStyleOverrides, setTileStyleOverrides] = useState<Record<string, "compact" | "default">>({});
  const getFolderSize = (folderKey: string): FolderSizeMode =>
    tileStyle === "default" ? "normal" : folderSizeOverrides[folderKey] ?? config.folderSize;
  const getTileStyle = (tileId: string): TileStyle =>
    tileStyleOverrides[tileId] ?? tileStyle;

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoverTimer(), []);

  const openEditGroupModal = (groupId: string) => {
    const meta = groupMetaState[groupId] ?? {
      label: groupId,
      description: "",
      icon: "folder",
      emoji: "📁",
    };
    setEditingGroupId(groupId);
    setEditGroupLabel(meta.label);
    setEditGroupDesc(meta.description);
    setEditGroupIcon(meta.icon);
    setEditGroupEmoji(meta.emoji);
  };

  const saveEditGroupModal = () => {
    if (!editingGroupId) return;
    setGroupMetaState((prev) => ({
      ...prev,
      [editingGroupId]: {
        label: editGroupLabel.trim() || prev[editingGroupId]?.label || editingGroupId,
        description: editGroupDesc.trim(),
        icon: editGroupIcon.trim() || prev[editingGroupId]?.icon || "folder",
        emoji: editGroupEmoji.trim() || prev[editingGroupId]?.emoji || "📁",
      },
    }));
    setEditingGroupId(null);
  };

  const openEditModal = (item: (typeof BETTER_LINK_TILES_FIXTURES)[number]) => {
    const id = item.link.id ?? "";
    setEditingId(id || null);
  };

  const editingItem = editingId
    ? linksState.find((item) => item.link.id === editingId) ?? null
    : null;

  const handleOptimisticLinkSave = (
    saved: {
      id: string;
      title: string;
      url: string;
      iconUrl: string;
      collection: string;
      folder?: string;
      statusCheck?: boolean;
    },
    mode: "create" | "update",
  ) => {
    if (mode !== "update") return;
    setLinksState((prev) =>
      prev.map((item) =>
        item.link.id === saved.id
          ? {
              ...item,
              link: {
                ...item.link,
                title: saved.title || item.link.title,
                name: saved.title || item.link.name,
                url: saved.url || item.link.url,
                iconUrl: saved.iconUrl || item.link.iconUrl,
                collection: saved.collection || item.link.collection,
                folder: saved.folder,
                statusCheck: saved.statusCheck,
              },
            }
          : item,
      ),
    );
  };

  const reorderGroupTab = (from: string, to: string) => {
    if (from === to) return;
    setGroupOrder((prev) => {
      const fromIdx = prev.indexOf(from as (typeof BETTER_LINK_GROUPS)[number]);
      const toIdx = prev.indexOf(to as (typeof BETTER_LINK_GROUPS)[number]);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const endDrag = () => {
    clearHoverTimer();
    setDraggedId(null);
    setDraggedGroupTab(null);
    setDragOverZone(null);
    setDragOverGroup(null);
  };

  const reorderLink = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setLinksState((prev) => {
      const fromIdx = prev.findIndex((item) => item.link.id === fromId);
      const toIdx = prev.findIndex((item) => item.link.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const moveLinkToGroup = (id: string, group: string) => {
    if (group !== "All") {
      setLinksState((prev) =>
        prev.map((item) =>
          item.link.id === id
            ? { ...item, link: { ...item.link, collection: group } }
            : item,
        ),
      );
    }
    setActiveGroup(group);
    setCarouselPage(0);
  };

  const schedulePageSwitch = (zone: "prev" | "next") => {
    if (dragOverZone === zone) return;
    clearHoverTimer();
    setDragOverZone(zone);
    hoverTimerRef.current = window.setTimeout(() => {
      setCarouselPage((prev) =>
        zone === "prev" ? Math.max(0, prev - 1) : Math.min(2, prev + 1),
      );
      setDragOverZone(null);
      hoverTimerRef.current = null;
    }, 450);
  };

  const scheduleGroupSwitch = (group: string) => {
    if (dragOverGroup === group) return;
    clearHoverTimer();
    setDragOverGroup(group);
    hoverTimerRef.current = window.setTimeout(() => {
      setActiveGroup(group);
      setCarouselPage(0);
      setDragOverGroup(null);
      hoverTimerRef.current = null;
    }, 450);
  };

  const visibleFolders = BETTER_LINK_FOLDERS_FIXTURES.filter(
    (folder) => activeGroup === "All" || folder.collection === activeGroup,
  );
  const visibleLinks = linksState.filter(
    (item) => activeGroup === "All" || item.link.collection === activeGroup,
  );

  const useThreeRows = tileStyle !== "default" && viewConfig.threeRowsIconOnly;

  // Sub-row grid (auto-rows-[30px]):
  //   - icon-only / hidden-label tile: row-span-2 (2/3 of a labeled row) -> 3 fit in 2 labeled rows!
  //   - labeled compact tile:          row-span-3
  //   - wide (2x1) folder:             col-span-2 row-span-2 (hidden label) or row-span-3 (labeled)
  //   - big (2x2) folder:              col-span-2 row-span-6 (flush with both 2 labeled & 3 icon rows!)
  const gridClass =
    tileStyle === "default"
      ? "grid grid-cols-[repeat(auto-fill,160px)] justify-center"
      : useThreeRows
        ? "grid grid-cols-[repeat(auto-fill,80px)] auto-rows-[30px] justify-center items-start [grid-auto-flow:dense]"
        : "grid grid-cols-[repeat(auto-fill,80px)] auto-rows-[98px] justify-center items-start [grid-auto-flow:dense]";

  const [firstFolder, ...restFolders] = visibleFolders;

  const renderFolder = (folder: (typeof BETTER_LINK_FOLDERS_FIXTURES)[number]) => {
    const folderSize = getFolderSize(folder.key);
    const folderShowsLabel = tileStyle !== "icon-only" && config.showLabel;
    const spanClass =
      tileStyle === "default"
        ? "flex w-full max-w-[160px] flex-col items-center gap-1.5"
        : folderSize === "big"
          ? useThreeRows
            ? "col-span-2 row-span-6 flex flex-col items-center gap-1.5"
            : "col-span-2 row-span-2 flex flex-col items-center gap-1.5"
          : folderSize === "wide"
            ? useThreeRows
              ? folderShowsLabel
                ? "col-span-2 row-span-3 flex flex-col items-center gap-1.5"
                : "col-span-2 row-span-2 flex flex-col items-center gap-1.5"
              : "col-span-2 row-span-1 flex flex-col items-center gap-1.5"
            : useThreeRows
              ? folderShowsLabel
                ? "row-span-3 flex flex-col items-center gap-1.5"
                : "row-span-2 flex flex-col items-center gap-1.5"
              : "flex flex-col items-center gap-1.5";
    return (
      <div key={folder.key} className={spanClass}>
        <LinkFolderVariantB
          name={folder.name}
          links={folder.links}
          style={tileStyle}
          config={config}
          editMode={viewConfig.pageEditMode}
          sizeOverride={folderSize}
          onChangeSize={(next) =>
            setFolderSizeOverrides((prev) => ({ ...prev, [folder.key]: next }))
          }
          monitoringDetails={BETTER_LINK_TILES_MONITORING}
          navigate={() => {}}
        />
      </div>
    );
  };

  const renderGroupTabNode = (group: (typeof BETTER_LINK_GROUPS)[number]) => {
    const meta = groupMetaState[group] ?? BETTER_LINK_GROUP_META[group];
    const glyph =
      viewConfig.groupIconKind === "emoji" ? (
        <span className="text-[17px] leading-none">{meta.emoji}</span>
      ) : (
        <MaterialSymbolsIcon name={meta.icon} size={18} />
      );
    if (viewConfig.groupTabContent === "icon-label") {
      return (
        <span className="inline-flex items-center gap-1.5">
          {glyph}
          <span>{meta.label}</span>
        </span>
      );
    }
    return meta.label;
  };

  const tabItems = groupOrder.map((group) => ({
    value: group,
    label: renderGroupTabNode(group),
  }));

  const tabSwitcherItems = groupOrder.map((group) => {
    const meta = groupMetaState[group] ?? BETTER_LINK_GROUP_META[group];
    if (viewConfig.groupTabContent === "icon-label") {
      return { value: group, label: `${meta.emoji} ${meta.label}` };
    }
    return { value: group, label: meta.label };
  });

  const carouselRef = useRef<HTMLDivElement>(null);
  const horizontalGestureRef = useRef<{ lastEvent: number; consumed: boolean }>({
    lastEvent: 0,
    consumed: false,
  });
  const verticalGestureRef = useRef<{ lastEvent: number; consumed: boolean }>({
    lastEvent: 0,
    consumed: false,
  });
  const pageCount = 3;

  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;

    const GESTURE_IDLE_MS = 25;

    const handleNativeWheel = (event: WheelEvent) => {
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      const isHorizontalGesture = absX > absY && absX >= 8;

      // Always lock global page scroll while hovering the link view carousel.
      if (isHorizontalGesture || pageCount > 1) {
        event.preventDefault();
        event.stopPropagation();
      }

      const now = Date.now();

      if (isHorizontalGesture) {
        const state = horizontalGestureRef.current;
        if (now - state.lastEvent > GESTURE_IDLE_MS) {
          state.consumed = false;
        }
        state.lastEvent = now;
        if (state.consumed) return;

        state.consumed = true;
        setActiveGroup((prev) => {
          const idx = groupOrder.indexOf(prev as (typeof BETTER_LINK_GROUPS)[number]);
          const nextIdx = Math.max(
            0,
            Math.min(groupOrder.length - 1, idx + (event.deltaX > 0 ? 1 : -1)),
          );
          if (nextIdx !== idx) {
            setCarouselPage(0);
          }
          return groupOrder[nextIdx];
        });
        return;
      }

      if (absY >= 8 && pageCount > 1) {
        const state = verticalGestureRef.current;
        if (now - state.lastEvent > GESTURE_IDLE_MS) {
          state.consumed = false;
        }
        state.lastEvent = now;
        if (state.consumed) return;

        state.consumed = true;
        // Small/medium scroll steps 1 page; a large swipe steps 2 pages.
        const step = absY >= 110 ? 2 : 1;
        setCarouselPage((prev) =>
          Math.max(0, Math.min(pageCount - 1, prev + (event.deltaY > 0 ? step : -step))),
        );
      }
    };

    el.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleNativeWheel);
  }, [pageCount, groupOrder]);

  const renderPage = (pageIdx: number) => {
    const isCompact = tileStyle !== "default";
    // Paginate items into discrete pages so extra rows never peek underneath.
    const page0LinkLimit = isCompact
      ? useThreeRows
        ? config.folderSize === "big"
          ? 18
          : 21
        : config.folderSize === "big"
          ? 12
          : config.folderSize === "wide"
            ? 13
            : 14
      : 6;
    const subsequentLimit = isCompact ? (useThreeRows ? 24 : 16) : 6;

    let pageFolders: typeof visibleFolders = [];
    let pageLinks: typeof visibleLinks = [];

    if (pageIdx === 0) {
      pageFolders = visibleFolders.slice(0, 1);
      pageLinks = visibleLinks.slice(0, page0LinkLimit);
    } else if (pageIdx === 1) {
      pageFolders = visibleFolders.slice(1);
      pageLinks = visibleLinks.slice(page0LinkLimit, page0LinkLimit + subsequentLimit);
    } else {
      pageLinks = visibleLinks.slice(page0LinkLimit + subsequentLimit);
    }

    const [pageFirstFolder, ...pageRestFolders] = pageFolders;

    if (pageFolders.length === 0 && pageLinks.length === 0) {
      return (
        <div className="flex h-full items-center justify-center text-xs text-white/40">
          no more items
        </div>
      );
    }

    return (
      <div className={gridClass} style={{ gap: `${viewConfig.gridGapPx}px` }}>
        {pageFirstFolder && renderFolder(pageFirstFolder)}
        {pageLinks.map((item) => {
          const id = item.link.id ?? "";
          const isDragged = draggedId === id;
          const itemStyle = getTileStyle(id);
          const isExpandedInCompact = tileStyle !== "default" && itemStyle === "default";
          const tileShowsLabel = itemStyle !== "icon-only" && config.showLabel && !hiddenLabelIds[id];
          const compactSpanClass = useThreeRows
            ? tileShowsLabel
              ? "row-span-3"
              : "row-span-2"
            : "";
          return (
            <div
              key={`${pageIdx}-${id}`}
              draggable
              onDragStart={(e) => {
                if ((e.target as HTMLElement | null)?.closest("[data-resize-handle]")) {
                  e.preventDefault();
                  return;
                }
                setDraggedId(id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", id);
              }}
              onDragOver={(e) => {
                if (!draggedId || draggedId === id) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                // Immediately reorder while hovering so neighboring tiles slide apart.
                reorderLink(draggedId, id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                endDrag();
              }}
              onDragEnd={endDrag}
              onContextMenu={(e) => {
                e.preventDefault();
                openEditModal(item);
              }}
              className={`cursor-grab select-none active:cursor-grabbing transition-transform duration-200 ease-out ${
                tileStyle === "default"
                  ? "flex w-full max-w-[160px] flex-col items-center gap-1.5"
                  : isExpandedInCompact
                    ? "col-span-2 row-span-3 flex w-full max-w-[160px] flex-col items-center justify-self-center gap-1.5"
                    : `${compactSpanClass} flex flex-col items-center gap-1.5`
              } ${isDragged ? "opacity-30 scale-95" : ""}`}
            >
              <LinkTileVariantB
                link={item.link}
                style={itemStyle}
                config={config}
                editMode={viewConfig.pageEditMode}
                onEdit={() => openEditModal(item)}
                labelHidden={Boolean(hiddenLabelIds[id])}
                onToggleLabelHidden={() =>
                  setHiddenLabelIds((prev) => ({ ...prev, [id]: !prev[id] }))
                }
                onChangeStyle={(next) =>
                  setTileStyleOverrides((prev) => ({ ...prev, [id]: next }))
                }
                monitoringDetails={BETTER_LINK_TILES_MONITORING}
                navigate={() => {}}
              />
            </div>
          );
        })}
        {pageRestFolders.map(renderFolder)}
      </div>
    );
  };

  const pageLabels = ["Page 1", "Page 2", "Page 3"];

  return (
    <div className="space-y-2.5">
      {(viewConfig.groupTabStyle !== "hidden" || viewConfig.pageEditMode) && (
        <div className="relative flex min-h-7 items-center justify-center">
          {viewConfig.groupTabStyle !== "hidden" && (
          viewConfig.groupTabStyle === "icon-only" ? (
            <div
              role="tablist"
              aria-label="Link group markers"
              className="inline-flex items-center gap-5"
            >
              {groupOrder.map((group) => {
                const meta = groupMetaState[group] ?? {
                  ...BETTER_LINK_GROUP_META[group],
                  description: "",
                };
                const active = activeGroup === group;
                const isTabDragged = draggedGroupTab === group;
                return (
                  <button
                    key={group}
                    type="button"
                    role="tab"
                    draggable
                    aria-selected={active}
                    aria-label={meta.label}
                    title={meta.description ? `${meta.label} — ${meta.description}` : meta.label}
                    onClick={() => setActiveGroup(group)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      openEditGroupModal(group);
                    }}
                    onDragStart={(e) => {
                      setDraggedGroupTab(group);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/group-tab", group);
                    }}
                    onDragOver={(e) => {
                      if (draggedGroupTab) {
                        e.preventDefault();
                        reorderGroupTab(draggedGroupTab, group);
                        return;
                      }
                      if (!draggedId) return;
                      e.preventDefault();
                      scheduleGroupSwitch(group);
                    }}
                    onDragLeave={() => {
                      clearHoverTimer();
                      if (dragOverGroup === group) setDragOverGroup(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedGroupTab) {
                        endDrag();
                        return;
                      }
                      const fromId = draggedId || e.dataTransfer.getData("text/plain");
                      if (fromId) moveLinkToGroup(fromId, group);
                      endDrag();
                    }}
                    onDragEnd={endDrag}
                    className={`inline-flex cursor-grab items-center justify-center rounded-lg bg-transparent p-1 transition-all duration-300 ease-out active:cursor-grabbing focus-visible:outline-none ${
                      active
                        ? "opacity-100 text-white"
                        : "opacity-40 grayscale text-white hover:opacity-100 hover:grayscale-0 hover:text-primary"
                    } ${dragOverGroup === group ? "ring-2 ring-primary/80 opacity-100 grayscale-0" : ""} ${
                      isTabDragged ? "opacity-30 scale-90" : ""
                    }`}
                  >
                    {viewConfig.groupIconKind === "emoji" ? (
                      <span className="text-xl leading-none">{meta.emoji}</span>
                    ) : (
                      <MaterialSymbolsIcon name={meta.icon} size={20} />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              {viewConfig.groupTabStyle === "sliding-pill" && (
                <SlidingPillTabs
                  listLabel="Link group markers"
                  value={activeGroup}
                  onValueChange={setActiveGroup}
                  tabs={tabItems}
                />
              )}
              {viewConfig.groupTabStyle === "secondary-pill" && (
                <SlidingPillTabs
                  variant="secondary"
                  listLabel="Link group markers"
                  value={activeGroup}
                  onValueChange={setActiveGroup}
                  tabs={tabItems}
                />
              )}
              {viewConfig.groupTabStyle === "tab-switcher" && (
                <TabSwitcher
                  value={activeGroup}
                  onValueChange={setActiveGroup}
                  items={tabSwitcherItems}
                  className="justify-center"
                />
              )}
              {viewConfig.groupTabStyle === "underline" && (
                <div role="tablist" aria-label="Link group markers" className="inline-flex items-center gap-4 border-b border-white/15">
                  {tabItems.map((tab) => {
                    const active = activeGroup === tab.value;
                    return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      draggable
                      aria-selected={active}
                      onClick={() => setActiveGroup(tab.value)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openEditGroupModal(tab.value);
                      }}
                      onDragStart={(e) => {
                        setDraggedGroupTab(tab.value);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/group-tab", tab.value);
                      }}
                      onDragOver={(e) => {
                        if (draggedGroupTab) {
                          e.preventDefault();
                          reorderGroupTab(draggedGroupTab, tab.value);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        endDrag();
                      }}
                      onDragEnd={endDrag}
                      className={`-mb-px cursor-grab border-b-2 pb-1.5 text-sm transition-all duration-300 ease-out active:cursor-grabbing ${
                        active
                          ? "border-primary font-medium text-white"
                          : "border-transparent text-white/50 hover:text-white"
                      } ${draggedGroupTab === tab.value ? "opacity-30" : ""}`}
                    >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )
          )}
          <button
            type="button"
            onClick={() => setTabSettingsOpen(true)}
            aria-label="Edit Link View"
            aria-hidden={!viewConfig.pageEditMode}
            tabIndex={viewConfig.pageEditMode ? 0 : -1}
            title="Edit Link View"
            className={`absolute right-0 top-1/2 flex h-7 w-7 -translate-y-1/2 shrink-0 items-center justify-center rounded-md bg-transparent text-white/55 transition-[opacity,transform,background-color,color] duration-250 ease-out hover:bg-white/10 hover:text-white ${
              viewConfig.pageEditMode
                ? "pointer-events-auto scale-100 opacity-100"
                : "pointer-events-none scale-90 opacity-0"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {draggedId && (
        <div
          onDragOver={(e) => {
            if (carouselPage <= 0) return;
            e.preventDefault();
            schedulePageSwitch("prev");
          }}
          onDragLeave={() => {
            clearHoverTimer();
            if (dragOverZone === "prev") setDragOverZone(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (carouselPage > 0) setCarouselPage((prev) => Math.max(0, prev - 1));
            setDragOverZone(null);
          }}
          className={`flex h-7 items-center justify-center rounded-lg border border-dashed text-[11px] transition-colors ${
            carouselPage <= 0
              ? "border-white/10 text-white/25"
              : dragOverZone === "prev"
                ? "border-primary bg-primary/15 text-white"
                : "border-white/25 bg-white/5 text-white/70"
          }`}
        >
          previous page
        </div>
      )}

      {viewConfig.carouselDirection === "vertical" ? (
        <div className="relative flex items-center gap-2 -mr-3">
          <div
            ref={carouselRef}
            className="h-[228px] min-w-0 flex-1 overflow-hidden overscroll-contain"
          >
            <div
              className="flex h-full flex-col transition-transform duration-300 ease-out"
              style={{ transform: `translateY(-${carouselPage * 100}%)` }}
            >
              {pageLabels.map((label, idx) => (
                <div key={label} className="h-[228px] w-full shrink-0 overflow-hidden px-2 pt-2">
                  {renderPage(idx)}
                </div>
              ))}
            </div>
          </div>

          <nav
            aria-label="Carousel pages"
            className="flex shrink-0 flex-col items-center gap-2"
          >
            {pageLabels.map((label, idx) => {
              const active = carouselPage === idx;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setCarouselPage(idx)}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    active ? "bg-white" : "bg-white/40 hover:bg-white/70"
                  }`}
                />
              );
            })}
          </nav>
        </div>
      ) : (
        <div className="space-y-4">
          <div ref={carouselRef} className="overflow-hidden overscroll-contain">
            <div
              className="flex transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${carouselPage * 100}%)` }}
            >
              {pageLabels.map((label, idx) => (
                <div key={label} className="w-full shrink-0 px-2 pt-2">
                  {renderPage(idx)}
                </div>
              ))}
            </div>
          </div>

          <nav
            aria-label="Carousel pages"
            className="flex items-center justify-center gap-2"
          >
            {pageLabels.map((label, idx) => {
              const active = carouselPage === idx;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setCarouselPage(idx)}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    active ? "bg-white" : "bg-white/40 hover:bg-white/70"
                  }`}
                />
              );
            })}
          </nav>
        </div>
      )}

      {draggedId && (
        <div
          onDragOver={(e) => {
            if (carouselPage >= pageCount - 1) return;
            e.preventDefault();
            schedulePageSwitch("next");
          }}
          onDragLeave={() => {
            clearHoverTimer();
            if (dragOverZone === "next") setDragOverZone(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (carouselPage < pageCount - 1) {
              setCarouselPage((prev) => Math.min(pageCount - 1, prev + 1));
            }
            setDragOverZone(null);
          }}
          className={`flex h-7 items-center justify-center rounded-lg border border-dashed text-[11px] transition-colors ${
            carouselPage >= pageCount - 1
              ? "border-white/10 text-white/25"
              : dragOverZone === "next"
                ? "border-primary bg-primary/15 text-white"
                : "border-white/25 bg-white/5 text-white/70"
          }`}
        >
          next page
        </div>
      )}

      <Dialog
        open={editingItem !== null}
        onOpenChange={(open) => {
          if (!open) setEditingId(null);
        }}
      >
        <DialogContent className="frosted text-foreground max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Link</DialogTitle>
          </DialogHeader>
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading link editor…</p>}>
            <LinkDetailsForm
              link={
                editingItem
                  ? {
                      id: editingItem.link.id,
                      name: editingItem.link.title || editingItem.link.name,
                      url: editingItem.link.url,
                      icon: editingItem.link.iconUrl,
                      linkGroup: editingItem.link.collection,
                      folder: editingItem.link.folder,
                      statusCheck: editingItem.link.statusCheck,
                    }
                  : undefined
              }
              renderPreview={(preview) => {
                if (!editingItem) return null;
                const id = editingItem.link.id ?? "";
                return (
                  <LinkTileVariantB
                    link={{
                      ...editingItem.link,
                      title: preview.name,
                      name: preview.name,
                      url: preview.url,
                      iconUrl: preview.iconUrl,
                      statusCheck: preview.statusCheck,
                    }}
                    style={getTileStyle(id)}
                    config={config}
                    editMode
                    alwaysShowControls
                    labelHidden={Boolean(hiddenLabelIds[id])}
                    onToggleLabelHidden={() =>
                      setHiddenLabelIds((prev) => ({ ...prev, [id]: !prev[id] }))
                    }
                    onChangeStyle={(next) =>
                      setTileStyleOverrides((prev) => ({ ...prev, [id]: next }))
                    }
                    monitoringDetails={BETTER_LINK_TILES_MONITORING}
                    navigate={() => {}}
                  />
                );
              }}
              onClose={() => setEditingId(null)}
              onOptimisticSave={handleOptimisticLinkSave}
            />
          </Suspense>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingGroupId !== null}
        onOpenChange={(open) => {
          if (!open) setEditingGroupId(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="frosted border-white/15 text-foreground sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle>Edit Group</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="md-group-title">Title</Label>
              <Input
                id="md-group-title"
                value={editGroupLabel}
                onChange={(e) => setEditGroupLabel(e.target.value)}
                placeholder="Infrastructure"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="md-group-desc">Description</Label>
              <Input
                id="md-group-desc"
                value={editGroupDesc}
                onChange={(e) => setEditGroupDesc(e.target.value)}
                placeholder="Core servers, networking, and monitoring"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="md-group-icon">Icon (Material)</Label>
                <Input
                  id="md-group-icon"
                  value={editGroupIcon}
                  onChange={(e) => setEditGroupIcon(e.target.value)}
                  placeholder="build"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="md-group-emoji">Emoji</Label>
                <Input
                  id="md-group-emoji"
                  value={editGroupEmoji}
                  onChange={(e) => setEditGroupEmoji(e.target.value)}
                  placeholder="🛠️"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditingGroupId(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveEditGroupModal}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={tabSettingsOpen} onOpenChange={setTabSettingsOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="frosted border-white/15 text-foreground sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle>Edit Link View</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {/* Group Bar section */}
            <div className="space-y-3">
              <h4 className="text-xs font-medium text-white/55">Group Bar</h4>
              <div className="space-y-1.5">
                <Label>Tab Style</Label>
                <div>
                  <ShowcaseSegmentedControl
                    label="Group tab style"
                    value={viewConfig.groupTabStyle}
                    onValueChange={(value) => onChangeViewConfig({ groupTabStyle: value })}
                    options={GROUP_TAB_OPTIONS}
                  />
                </div>
              </div>
              {viewConfig.groupTabStyle !== "hidden" && viewConfig.groupTabStyle !== "icon-only" && (
                <div className="space-y-1.5">
                  <Label>Tab Content</Label>
                  <div>
                    <ShowcaseSegmentedControl
                      label="Group tab content"
                      value={viewConfig.groupTabContent}
                      onValueChange={(value) => onChangeViewConfig({ groupTabContent: value })}
                      options={GROUP_TAB_CONTENT_OPTIONS}
                    />
                  </div>
                </div>
              )}
              {viewConfig.groupTabStyle !== "hidden" &&
                (viewConfig.groupTabStyle === "icon-only" ||
                  viewConfig.groupTabContent === "icon-label") && (
                  <div className="space-y-1.5">
                    <Label>Icon Style</Label>
                    <div>
                      <ShowcaseSegmentedControl
                        label="Group icon style"
                        value={viewConfig.groupIconKind}
                        onValueChange={(value) => onChangeViewConfig({ groupIconKind: value })}
                        options={GROUP_ICON_KIND_OPTIONS}
                      />
                    </div>
                  </div>
                )}
            </div>

            {/* Tiles section */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <h4 className="text-xs font-medium text-white/55">Tiles</h4>
              <div className="space-y-1.5">
                <Label>Default Link Tile</Label>
                <div>
                  <ShowcaseSegmentedControl
                    label="Default link tile style"
                    value={tileStyle}
                    onValueChange={onChangeTileStyle}
                    options={[
                      { value: "compact", label: "compact" },
                      { value: "default", label: "default" },
                    ]}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Grid Gap</Label>
                  <span className="font-mono text-xs text-white/55">{viewConfig.gridGapPx}px</span>
                </div>
                <Slider
                  min={4}
                  max={24}
                  step={2}
                  value={[viewConfig.gridGapPx]}
                  onValueChange={([value]) => {
                    if (typeof value === "number") onChangeViewConfig({ gridGapPx: value });
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Carousel Direction</Label>
                <div>
                  <ShowcaseSegmentedControl
                    label="Carousel direction"
                    value={viewConfig.carouselDirection}
                    onValueChange={(value) => onChangeViewConfig({ carouselDirection: value })}
                    options={[
                      { value: "horizontal", label: "horizontal" },
                      { value: "vertical", label: "vertical" },
                    ]}
                  />
                </div>
              </div>
              {tileStyle !== "default" && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <Label htmlFor="md-edit-view-three-rows" className="cursor-pointer">
                    Compact 3-Row Stack (Hidden Labels)
                  </Label>
                  <Switch
                    id="md-edit-view-three-rows"
                    checked={viewConfig.threeRowsIconOnly}
                    onCheckedChange={(checked) =>
                      onChangeViewConfig({ threeRowsIconOnly: checked })
                    }
                  />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button size="sm" onClick={() => setTabSettingsOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const BEFORE_NOTES = (
  <ul className="space-y-1 px-1 text-xs text-neutral-500 dark:text-neutral-400">
    <li>
      • Mid-word breaks (<code>Proxm / ox VE</code>) and single-letter orphans (
      <code>Grafan / a</code>, <code>TrueNA / S</code>).
    </li>
    <li>
      • Ellipsis (<code>…</code>) replaces short tails that cost almost the same visual width.
    </li>
    <li>• Status dot sits inline beside text, stealing horizontal label space.</li>
  </ul>
);

const AFTER_NOTE =
  "Smart orphan-free label wrapping (smartLabel.ts), slightly wider label slot (w-20), and a borderless status dot anchored to the top-right corner of the icon.";

export default function BetterLinkTilesProposalPage() {
  const [viewMode, setViewMode] = useState<ViewMode>("after");
  const [tileStyle, setTileStyle] = useState<TileStyle>("compact");
  const [config, setConfig] = useState<LinkTileProposalConfig>(DEFAULT_TILE_PROPOSAL_CONFIG);
  const [viewConfig, setViewConfig] = useState<LinkViewProposalConfig>(
    DEFAULT_VIEW_PROPOSAL_CONFIG,
  );

  const patchConfig = (patch: Partial<LinkTileProposalConfig>) =>
    setConfig((prev) => ({ ...prev, ...patch }));
  const patchViewConfig = (patch: Partial<LinkViewProposalConfig>) =>
    setViewConfig((prev) => ({ ...prev, ...patch }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ShowcaseSegmentedControl
          label="Proposal view"
          value={viewMode}
          onValueChange={setViewMode}
          options={VIEW_OPTIONS}
        />
        <div className="flex flex-wrap items-center gap-2">
          {viewMode !== "before" && tileStyle !== "default" && (
            <button
              type="button"
              onClick={() => patchViewConfig({ pageEditMode: !viewConfig.pageEditMode })}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                viewConfig.pageEditMode
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-neutral-200 bg-neutral-50 text-neutral-600 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
              }`}
            >
              {viewConfig.pageEditMode ? "editing" : "edit mode"}
            </button>
          )}
          <ShowcaseSegmentedControl
            label="Tile style"
            value={tileStyle}
            onValueChange={setTileStyle}
            options={STYLE_OPTIONS}
          />
        </div>
      </div>

      {viewMode === "before" && (
        <div className="space-y-3">
          <ShowcaseFrame
            title="before (production)"
            description="Real LinkTile component from LinkView.tsx."
            defaultSurface="frosted-dark"
          >
            <BeforeGrid tileStyle={tileStyle} />
          </ShowcaseFrame>
          {BEFORE_NOTES}
        </div>
      )}

      {viewMode === "after" && (
        <div className="space-y-3">
          <ShowcaseFrame
            title="after (proposal)"
            description="Smart line-break formatter + borderless top-right status dot on the icon."
            defaultSurface="frosted-dark"
            resizable
          >
            <AfterGrid
              tileStyle={tileStyle}
              onChangeTileStyle={setTileStyle}
              config={config}
              viewConfig={viewConfig}
              onChangeViewConfig={patchViewConfig}
            />
          </ShowcaseFrame>
          <p className="px-1 text-xs text-neutral-500 dark:text-neutral-400">{AFTER_NOTE}</p>
        </div>
      )}

      {viewMode === "compare" && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <div className="space-y-3">
            <ShowcaseFrame
              title="before (production)"
              description="Real LinkTile component."
              defaultSurface="frosted-dark"
            >
              <BeforeGrid tileStyle={tileStyle} />
            </ShowcaseFrame>
            {BEFORE_NOTES}
          </div>

          <div className="space-y-3">
            <ShowcaseFrame
              title="after (proposal)"
              description="Smart wrap + borderless corner dot."
              defaultSurface="frosted-dark"
              resizable
            >
              <AfterGrid
              tileStyle={tileStyle}
              onChangeTileStyle={setTileStyle}
              config={config}
              viewConfig={viewConfig}
              onChangeViewConfig={patchViewConfig}
            />
            </ShowcaseFrame>
            <p className="px-1 text-xs text-neutral-500 dark:text-neutral-400">{AFTER_NOTE}</p>
          </div>
        </div>
      )}

      {viewMode !== "before" && (
        <div className="space-y-4">
          <CustomizeLinksPanel
            config={config}
            tileStyle={tileStyle}
            onChange={patchConfig}
            onReset={() => setConfig(DEFAULT_TILE_PROPOSAL_CONFIG)}
          />
          <CustomizeLinkViewPanel
            viewConfig={viewConfig}
            onChange={patchViewConfig}
            onReset={() => setViewConfig(DEFAULT_VIEW_PROPOSAL_CONFIG)}
          />
        </div>
      )}

      <section className="space-y-2 px-1">
        <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          variants
        </h2>
        <ul className="space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
          {BETTER_LINK_TILES_FIXTURES.filter((item) => item.label !== "demo service").map((item) => (
            <li key={item.link.id}>
              <span className="font-medium text-neutral-700 dark:text-neutral-300">
                {item.link.title || item.link.name}
              </span>
              {" — "}
              {item.label}
            </li>
          ))}
          {viewMode !== "before" &&
            BETTER_LINK_FOLDERS_FIXTURES.map((folder) => (
              <li key={folder.key}>
                <span className="font-medium text-neutral-700 dark:text-neutral-300">
                  {folder.name}
                </span>
                {" — "}
                {folder.label}
              </li>
            ))}
        </ul>
      </section>

      <section className="space-y-3 px-1">
        <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          summary of changes
        </h2>
        <div className="space-y-2.5 text-xs text-neutral-500 dark:text-neutral-400">
          <div>
            <h3 className="font-medium text-neutral-700 dark:text-neutral-300">link tile</h3>
            <ul className="mt-0.5 space-y-0.5">
              <li>• Smart orphan-free label wrapping (<code>smartLabel.ts</code>) avoiding mid-word breaks and pointless ellipses.</li>
              <li>• Borderless status dot anchored to the top-right corner of the icon instead of inline next to text.</li>
              <li>• Capped <code>default</code> tile width (<code>max-w-[160px]</code>) with consistent fallback icon alignment.</li>
              <li>• Disabled text selection and native image/link dragging out of tiles.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-neutral-700 dark:text-neutral-300">folders</h3>
            <ul className="mt-0.5 space-y-0.5">
              <li>• Unified overflow rule: show all icons directly when they fit, or replace the last slot with <code>+X</code>.</li>
              <li>• Three compact sizes (<code>1×1</code> 2×2, <code>wide</code> 3×1, <code>2×2</code> 3×3); <code>default</code> folders stay single-row.</li>
              <li>• Customizable expanded width, height, and mini-icon size independent of regular tile icons.</li>
              <li>• Borderless <code>folder box</code> mode removes the outer card and wraps each mini icon and <code>+X</code> chip in adaptive <code>frosted-lite</code> with a tight <code>gap-0.5</code>.</li>
              <li>• Popover header toggles for preview grid mode and per-folder size cycling.</li>
              <li>• Smooth <code>380ms cubic-bezier(0.22, 1, 0.36, 1)</code> width/height/padding/gap morphing when resizing.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-neutral-700 dark:text-neutral-300">group tabs</h3>
            <ul className="mt-0.5 space-y-0.5">
              <li>• Added group icons/emojis with <code>label</code>, <code>icon + label</code>, and Arc-style bare <code>icon only</code> modes.</li>
              <li>• Switch between monochrome Material Symbols and grayscale→color emojis.</li>
              <li>• Steady icon sizing with crisp white active state and accent color on hover for unselected icons.</li>
              <li>• Multiple tab bar styles: <code>pill</code>, <code>secondary</code>, <code>frosted</code>, <code>underline</code>, and <code>hidden</code>.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-neutral-700 dark:text-neutral-300">carousel &amp; grid layout</h3>
            <ul className="mt-0.5 space-y-0.5">
              <li>• Dense CSS Grid packing so tiles always fill the next free slot beside expanded folders.</li>
              <li>• Discrete 2-row pagination so rows from the next page never peek out underneath.</li>
              <li>• Vertical carousel option with Dashwise-style dots stacked tightly along the right edge.</li>
              <li>• Auto-fill columns for <code>default</code> style (<code>repeat(auto-fill, 160px)</code>).</li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-neutral-700 dark:text-neutral-300">interactions</h3>
            <ul className="mt-0.5 space-y-0.5">
              <li>• Non-passive wheel lock while hovering the carousel; horizontal swipe latches to 1 group max (<code>25ms</code> release), vertical scroll scales 1 or 2 pages by swipe size.</li>
              <li>• Live-reordering drag-and-drop where neighboring tiles slide apart to make room.</li>
              <li>• <code>previous page</code> / <code>next page</code> drop zones above and below the grid, plus group tab drop targets.</li>
              <li>• Global <code>edit mode</code> shows an iOS-style curved bottom-right corner arc on compact folders and link tiles to drag-resize between <code>1×1</code>, <code>wide</code>, and <code>2×2</code> (or <code>compact</code> / <code>default</code>).</li>
              <li>• The <code>Edit Link</code> modal&apos;s <code>Preview (Editing)</code> section also shows the live corner drag handle so tile size and label visibility can be adjusted right inside the modal.</li>
              <li>• Hover edit icon badge appears in a frosted circle (bottom-right of icon in <code>compact</code>, beside label in <code>default</code>).</li>
              <li>• Right-click on any tile opens the edit modal to test title wrapping, group moves, and status dots live.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="space-y-2 px-1">
        <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          to-do
        </h2>
        <ul className="space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
          <li>• Integrate remaining production modals and dialogs into this proposal (edit group dialog, folder editing, and tab bar settings; edit link modal now uses production <code>LinkDetailsForm</code>).</li>
          <li>• Figure out customizable scroll sensitivity for carousel/group swiping (maybe under <code>Settings → General → Accessibility</code>).</li>
        </ul>
      </section>
    </div>
  );
}
