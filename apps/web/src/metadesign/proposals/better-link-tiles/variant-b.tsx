import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import AppIcon from "@dashwise/app-icon";
import { Icon } from "@iconify-icon/react";
import type { LinkType } from "@dashwise/types/links";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatLinkTileLabel } from "./smartLabel";

type MonitoringDetails = Record<string, { id: string; status: string }>;

export type FolderSizeMode = "normal" | "wide" | "big";

export interface LinkTileProposalConfig {
  maxLines: number;
  maxLineWidth: number;
  orphanTolerance: number;
  iconSize: number;
  folderIconSize: number;
  radiusPx: number;
  dotSizePx: number;
  dotInsetPx: number;
  showStatusDot: boolean;
  showLabel: boolean;
  folderSize: FolderSizeMode;
  folderContainer: boolean;
  folderExpandedWidth: number;
  folderExpandedHeight: number;
}

export const DEFAULT_TILE_PROPOSAL_CONFIG: LinkTileProposalConfig = {
  maxLines: 2,
  maxLineWidth: 9.4,
  orphanTolerance: 2.15,
  iconSize: 38,
  folderIconSize: 26,
  radiusPx: 16,
  dotSizePx: 12,
  dotInsetPx: -4,
  showStatusDot: true,
  showLabel: true,
  folderSize: "normal",
  folderContainer: true,
  folderExpandedWidth: 144,
  folderExpandedHeight: 176,
};

function statusColor(status?: string) {
  if (status === "healthy") return "var(--primary)";
  if (status === "disabled") return "#9CA3AF";
  return "#6B7280";
}

/**
 * Better Link Tiles proposal component with customizable wrapping & badge properties.
 */
export function LinkTileVariantB({
  link,
  monitoringDetails,
  navigate,
  style = "compact",
  config = DEFAULT_TILE_PROPOSAL_CONFIG,
  editMode = false,
  onChangeStyle,
  labelHidden = false,
  onToggleLabelHidden,
  onEdit,
  alwaysShowControls = false,
}: {
  link: LinkType;
  monitoringDetails: MonitoringDetails;
  navigate: (to: string) => void;
  style?: "default" | "compact" | "icon-only";
  config?: LinkTileProposalConfig;
  editMode?: boolean;
  onChangeStyle?: (next: "compact" | "default") => void;
  labelHidden?: boolean;
  onToggleLabelHidden?: () => void;
  onEdit?: () => void;
  alwaysShowControls?: boolean;
}) {
  const [defaultSlim, setDefaultSlim] = useState(false);
  const title = link.title || link.name || link.url || "";
  const entry = link.id ? monitoringDetails[link.id] : undefined;
  const effectiveMaxLines = style === "default" ? 1 : config.maxLines;
  const effectiveLineWidth =
    style === "default" ? Math.max(10, config.maxLineWidth + 4.6) : config.maxLineWidth;

  const { lines } = formatLinkTileLabel(title, {
    maxLineWidth: effectiveLineWidth,
    maxLines: effectiveMaxLines,
    orphanTolerance: config.orphanTolerance,
  });

  const badge =
    config.showStatusDot && link.statusCheck ? (
      <button
        type="button"
        aria-label={`Show monitoring details for ${title}`}
        title={`Show monitoring details for ${title}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (entry?.id) navigate(`/apps/monitoring/${entry.id}`);
        }}
        style={{
          width: `${config.dotSizePx}px`,
          height: `${config.dotSizePx}px`,
          top: `${config.dotInsetPx}px`,
          right: `${config.dotInsetPx}px`,
        }}
        className="absolute z-10 flex items-center justify-center rounded-full shadow-sm transition-transform hover:scale-110"
      >
        <span
          className="h-full w-full rounded-full"
          style={{ backgroundColor: statusColor(entry?.status) }}
          aria-hidden
        />
      </button>
    ) : null;

  const shouldShowLabel = style !== "icon-only" && config.showLabel && !labelHidden;

  const handleTileResizeDown = (event: React.PointerEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startY = event.clientY;
    const baseWidth = style === "default" ? 160 : 64;
    const baseHeight = style === "default" ? (defaultSlim ? 64 : 96) : 64;

    const handleMove = (moveEvent: PointerEvent) => {
      const targetW = baseWidth + (moveEvent.clientX - startX);
      const next: "compact" | "default" = targetW >= 108 ? "default" : "compact";
      onChangeStyle?.(next);

      // When a default tile has its label hidden, dragging vertically toggles slim vs normal height.
      if (next === "default" && !shouldShowLabel) {
        const targetH = baseHeight + (moveEvent.clientY - startY);
        setDefaultSlim(targetH < 80);
      } else if (shouldShowLabel) {
        setDefaultSlim(false);
      }
    };

    const handleUp = () => {
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };

    document.body.style.cursor = "nwse-resize";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const tileResizeHandle =
    editMode && onChangeStyle ? (
      <span
        role="button"
        data-resize-handle="true"
        tabIndex={-1}
        aria-label={`Drag to resize ${title}`}
        title="Drag right to expand to default, left to shrink to compact"
        onPointerDown={handleTileResizeDown}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className={`absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-[2px] text-white/75 transition-[opacity,transform,color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-white ${
          alwaysShowControls
            ? "scale-100 translate-x-0 translate-y-0 opacity-100"
            : "opacity-0 scale-75 translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0 group-hover:translate-y-0"
        }`}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <path
            d="M4 12.2C8.4 12.2 12.2 8.4 12.2 4"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    ) : null;

  const editCircleButton =
    onEdit && !(editMode && style !== "default") ? (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onEdit();
        }}
        title="Edit link"
        aria-label={`Edit ${title}`}
        className={
          style === "default"
            ? "frosted absolute bottom-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-full text-white/80 opacity-0 shadow-sm transition-all duration-150 group-hover:opacity-100 hover:text-white"
            : "frosted absolute -bottom-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full text-white/85 opacity-0 shadow-sm transition-all duration-150 group-hover:opacity-100 hover:text-white"
        }
      >
        <Icon
          icon="fa6-solid:pen-to-square"
          width={style === "default" ? 13 : 10}
          height={style === "default" ? 13 : 10}
          className="block"
        />
      </button>
    ) : null;

  if (style === "default") {
    return (
      <a
        href={link.url}
        draggable={false}
        onClick={(e) => {
          if (editMode && onEdit) {
            e.preventDefault();
            onEdit();
          }
        }}
        style={{
          borderRadius: `${config.radiusPx}px`,
          minHeight: !shouldShowLabel && defaultSlim ? "64px" : "96px",
          transition:
            "width 380ms cubic-bezier(0.22, 1, 0.36, 1), min-height 380ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease",
        }}
        className={`group relative flex w-full max-w-[160px] select-none flex-col items-center gap-1 frosted p-2 hover:text-primary ${
          shouldShowLabel ? "justify-between" : "justify-center"
        }`}
      >
        {badge}
        {editCircleButton}
        {tileResizeHandle}
        {link.iconUrl ? (
          <div
            className={`pointer-events-none flex items-center justify-center ${
              shouldShowLabel ? "m-2" : "m-0"
            }`}
            style={{ width: `${config.iconSize}px`, height: `${config.iconSize}px` }}
          >
            <AppIcon
              source={link.iconUrl}
              alt={title}
              className="h-full w-full"
              imageClassName="pointer-events-none h-full w-full select-none object-contain"
              monoClassName="bg-foreground transition-colors group-hover:bg-primary"
              lazy
            />
          </div>
        ) : (
          <div
            className={`pointer-events-none flex items-center justify-center ${
              shouldShowLabel ? "m-2" : "m-0"
            }`}
            style={{ width: `${config.iconSize}px`, height: `${config.iconSize}px` }}
          >
            <Icon
              icon="fa6-solid:folder"
              width={Math.round(config.iconSize * 0.8)}
              height={Math.round(config.iconSize * 0.8)}
              className="block opacity-25"
            />
          </div>
        )}
        {shouldShowLabel ? (
          <span className="relative inline-block max-w-[calc(100%-24px)] px-1 text-center text-sm text-white">
            <span className="block truncate">{lines[0] ?? title}</span>
            {editMode && onToggleLabelHidden && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleLabelHidden();
                }}
                aria-label={`Hide label for ${title}`}
                title={`Hide label for ${title}`}
                className={`absolute left-full top-1/2 ml-0.5 flex h-4 w-4 -translate-y-1/2 items-center justify-center rounded-md bg-transparent text-white/60 transition-all duration-150 hover:bg-white/10 hover:text-white ${
                  alwaysShowControls ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                }`}
              >
                <EyeOff className="h-3 w-3" />
              </button>
            )}
          </span>
        ) : (
          config.showLabel &&
          labelHidden &&
          editMode &&
          onToggleLabelHidden && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleLabelHidden();
              }}
              aria-label={`Show label for ${title}`}
              title={`Show label for ${title}`}
              className={`absolute bottom-1 left-1/2 z-20 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-md bg-transparent text-white/75 transition-all duration-150 hover:bg-white/15 hover:text-white ${
                alwaysShowControls ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              <Eye className="h-3 w-3" />
            </button>
          )
        )}
      </a>
    );
  }

  return (
    <a
      href={link.url}
      draggable={false}
      onClick={(e) => {
        if (editMode && onEdit) {
          e.preventDefault();
          onEdit();
        }
      }}
      title={title}
      aria-label={title}
      className="group relative flex w-20 select-none flex-col items-center justify-start gap-1.5 p-0 transition-colors"
    >
      <div className="relative h-16 w-16 shrink-0">
        {badge}
        {editCircleButton}
        <div
          style={{ borderRadius: `${config.radiusPx}px` }}
          className="flex h-full w-full items-center justify-center overflow-hidden frosted shadow-sm"
        >
          {link.iconUrl ? (
            <div
              className="pointer-events-none flex items-center justify-center"
              style={{ width: `${config.iconSize}px`, height: `${config.iconSize}px` }}
            >
              <AppIcon
                source={link.iconUrl}
                alt={title}
                className="h-full w-full"
                imageClassName="pointer-events-none h-full w-full select-none object-contain"
                monoClassName="bg-foreground"
                lazy
              />
            </div>
          ) : (
            <Icon
              icon="fa6-solid:folder"
              width={Math.round(config.iconSize * 0.85)}
              height={Math.round(config.iconSize * 0.85)}
              className="block shrink-0 opacity-25"
            />
          )}
        </div>
        {tileResizeHandle}
        {style === "compact" &&
          config.showLabel &&
          labelHidden &&
          editMode &&
          onToggleLabelHidden && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleLabelHidden();
              }}
              aria-label={`Show label for ${title}`}
              title={`Show label for ${title}`}
              className={`absolute bottom-0.5 left-1/2 z-20 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-md bg-transparent text-white/75 transition-all duration-150 hover:bg-white/15 hover:text-white ${
                alwaysShowControls ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              <Eye className="h-3 w-3" />
            </button>
          )}
      </div>

      {shouldShowLabel && (
        <span className="flex min-h-[28px] w-20 flex-col items-center justify-center text-center text-xs leading-tight text-white transition-colors group-hover:text-primary">
          {lines.map((line, i) => (
            <span
              key={i}
              className="relative inline-block whitespace-nowrap"
            >
              <span>{line}</span>
              {i === lines.length - 1 && editMode && onToggleLabelHidden && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleLabelHidden();
                  }}
                  aria-label={`Hide label for ${title}`}
                  title={`Hide label for ${title}`}
                  className={`absolute left-full top-1/2 ml-0.5 flex h-3.5 w-3.5 -translate-y-1/2 items-center justify-center rounded bg-transparent text-white/60 transition-all duration-150 hover:bg-white/10 hover:text-white ${
                    alwaysShowControls ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <EyeOff className="h-2.5 w-2.5" />
                </button>
              )}
            </span>
          ))}
        </span>
      )}
    </a>
  );
}

/**
 * Folder tile preview with a frosted 2×2 mini-icon grid and smart wrapped label.
 * Clicking opens a popover with the child LinkTileVariantB items.
 */
export function LinkFolderVariantB({
  name,
  links,
  monitoringDetails,
  navigate,
  style = "compact",
  config = DEFAULT_TILE_PROPOSAL_CONFIG,
  defaultPreview = true,
  sizeOverride,
  onChangeSize,
  editMode = false,
}: {
  name: string;
  links: LinkType[];
  monitoringDetails: MonitoringDetails;
  navigate: (to: string) => void;
  style?: "default" | "compact" | "icon-only";
  config?: LinkTileProposalConfig;
  defaultPreview?: boolean;
  sizeOverride?: FolderSizeMode;
  onChangeSize?: (next: FolderSizeMode) => void;
  editMode?: boolean;
}) {
  const [previewEnabled, setPreviewEnabled] = useState(defaultPreview);
  const [internalSize, setInternalSize] = useState<FolderSizeMode | null>(null);
  const resolvedSize: FolderSizeMode =
    style === "default" ? "normal" : sizeOverride ?? internalSize ?? config.folderSize;
  const isWide = resolvedSize === "wide";
  const isBig = resolvedSize === "big";
  const isExpanded = isWide || isBig;

  const effectiveMaxLines = style === "default" ? 1 : config.maxLines;
  const effectiveLineWidth =
    style === "default" ? Math.max(10, config.maxLineWidth + 4.6) : config.maxLineWidth;

  const { lines } = formatLinkTileLabel(name, {
    maxLineWidth: effectiveLineWidth,
    maxLines: effectiveMaxLines,
    orphanTolerance: config.orphanTolerance,
  });

  const shouldShowLabel = style !== "icon-only" && config.showLabel;
  const compactGridCols = isBig || isWide ? 3 : 2;
  const maxPreviewSlots = isBig ? 9 : style === "default" || isWide ? 3 : 4;
  const hasOverflow = links.length > maxPreviewSlots;
  const overflowCount = hasOverflow ? links.length - (maxPreviewSlots - 1) : 0;
  const previewLinks = hasOverflow
    ? links.slice(0, maxPreviewSlots - 1)
    : links.slice(0, maxPreviewSlots);

  const cycleSize = () => {
    const order: FolderSizeMode[] = ["normal", "wide", "big"];
    const next = order[(order.indexOf(resolvedSize) + 1) % order.length];
    if (onChangeSize) onChangeSize(next);
    else setInternalSize(next);
  };

  const sizeLabel = resolvedSize === "big" ? "2×2" : resolvedSize === "wide" ? "2×1" : "1×1";

  const handleCornerResizeDown = (event: React.PointerEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startY = event.clientY;
    const baseWidth = isExpanded ? config.folderExpandedWidth : 64;
    const baseHeight = isBig ? config.folderExpandedHeight : 64;

    const handleMove = (moveEvent: PointerEvent) => {
      const targetW = baseWidth + (moveEvent.clientX - startX);
      const targetH = baseHeight + (moveEvent.clientY - startY);
      let next: FolderSizeMode = "normal";
      if (targetW >= 100 && targetH >= 108) next = "big";
      else if (targetW >= 100) next = "wide";

      if (onChangeSize) onChangeSize(next);
      else setInternalSize(next);
    };

    const handleUp = () => {
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };

    document.body.style.cursor = "nwse-resize";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const cornerResizeHandle =
    editMode && style !== "default" ? (
      <span
        role="button"
        data-resize-handle="true"
        tabIndex={-1}
        aria-label={`Drag to resize folder ${name}`}
        title="Drag to resize folder (1×1 / wide / 2×2)"
        onPointerDown={handleCornerResizeDown}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-[2px] text-white/75 opacity-0 scale-75 translate-x-1 translate-y-1 transition-[opacity,transform,color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0 group-hover:translate-y-0 hover:text-white"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <path
            d="M4 12.2C8.4 12.2 12.2 8.4 12.2 4"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    ) : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        {style === "default" ? (
          <button
            type="button"
            draggable={false}
            style={{ borderRadius: `${config.radiusPx}px` }}
            className={`group relative flex min-h-18 w-full max-w-[160px] select-none flex-col items-center justify-between gap-1.5 transition-colors hover:text-primary ${
              config.folderContainer ? "frosted p-2" : "bg-transparent p-0"
            }`}
          >
            {previewEnabled && links.length > 0 ? (
              <div className="mt-1 flex items-center justify-center gap-1.5">
                {previewLinks.map((child) => (
                  <div
                    key={child.id}
                    className="flex h-10 w-10 items-center justify-center rounded-lg frosted"
                  >
                    <div
                      className="flex items-center justify-center"
                      style={{
                        width: `${config.folderIconSize}px`,
                        height: `${config.folderIconSize}px`,
                      }}
                    >
                      <AppIcon
                        source={child.iconUrl}
                        alt={child.title || ""}
                        className="h-full w-full"
                        imageClassName="h-full w-full object-contain"
                        lazy
                      />
                    </div>
                  </div>
                ))}
                {hasOverflow && (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg frosted font-mono text-xs font-semibold text-white/90 tabular-nums transition-colors group-hover:text-primary">
                    +{overflowCount}
                  </div>
                )}
              </div>
            ) : (
              <div
                className="m-2 flex items-center justify-center"
                style={{ width: `${config.iconSize}px`, height: `${config.iconSize}px` }}
              >
                <Icon
                  icon="fa6-solid:folder"
                  width={Math.round(config.iconSize * 0.8)}
                  height={Math.round(config.iconSize * 0.8)}
                  className="block opacity-60 transition-colors group-hover:text-primary"
                />
              </div>
            )}
            {shouldShowLabel && (
              <span className="max-w-full truncate px-1 text-center text-sm text-white">
                {lines[0] ?? name}
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            draggable={false}
            title={name}
            aria-label={`Open folder ${name}`}
            style={{
              width: isExpanded ? `${config.folderExpandedWidth + 8}px` : "80px",
              transition: "width 380ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease",
            }}
            className="group relative flex select-none flex-col items-center justify-start gap-1.5 p-0"
          >
            <div
              className="relative shrink-0 will-change-[width,height]"
              style={{
                width: isExpanded ? `${config.folderExpandedWidth}px` : "64px",
                height: isBig ? `${config.folderExpandedHeight}px` : "64px",
                transition:
                  "width 380ms cubic-bezier(0.22, 1, 0.36, 1), height 380ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
            {previewEnabled && links.length > 0 ? (
              <div
                style={{
                  borderRadius: config.folderContainer ? `${config.radiusPx}px` : undefined,
                  gridTemplateColumns: `repeat(${compactGridCols}, minmax(0, 1fr))`,
                  transition: "padding 380ms cubic-bezier(0.22, 1, 0.36, 1), gap 380ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className={`grid h-full w-full shrink-0 overflow-hidden ${
                  config.folderContainer
                    ? "frosted gap-1.5 p-2.5 shadow-sm"
                    : "gap-0.5 bg-transparent p-0"
                } ${isBig ? "grid-rows-3" : isWide ? "grid-rows-1" : "grid-rows-2"}`}
              >
                {previewLinks.map((child) => (
                  <div
                    key={child.id}
                    className={`flex items-center justify-center ${
                      config.folderContainer
                        ? "rounded-md bg-white/5"
                        : "frosted-lite rounded-lg"
                    }`}
                  >
                    <div
                      className="pointer-events-none flex items-center justify-center"
                      style={{
                        width: `${isExpanded ? config.folderIconSize : Math.round(config.folderIconSize * 0.65)}px`,
                        height: `${isExpanded ? config.folderIconSize : Math.round(config.folderIconSize * 0.65)}px`,
                        maxWidth: "90%",
                        maxHeight: "90%",
                      }}
                    >
                      <AppIcon
                        source={child.iconUrl}
                        alt={child.title || ""}
                        className="h-full w-full"
                        imageClassName="pointer-events-none h-full w-full select-none object-contain"
                        lazy
                      />
                    </div>
                  </div>
                ))}
                {hasOverflow && (
                  <div
                    className={`flex items-center justify-center font-mono font-semibold leading-none text-white/90 tabular-nums ${
                      config.folderContainer
                        ? "rounded-md bg-white/10"
                        : "frosted-lite rounded-lg"
                    } ${isExpanded ? "text-[11px]" : "text-[9px]"}`}
                  >
                    +{overflowCount}
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  borderRadius: config.folderContainer ? `${config.radiusPx}px` : undefined,
                }}
                className={`flex h-full w-full shrink-0 items-center justify-center overflow-hidden ${
                  config.folderContainer ? "frosted shadow-sm" : "bg-transparent"
                }`}
              >
                <Icon
                  icon="fa6-solid:folder"
                  width={Math.round(config.iconSize * 0.85)}
                  height={Math.round(config.iconSize * 0.85)}
                  className="block shrink-0 opacity-60"
                />
              </div>
            )}
            {cornerResizeHandle}
            </div>

            {shouldShowLabel && (
              <span
                style={{
                  width: isExpanded ? `${config.folderExpandedWidth + 8}px` : "80px",
                  transition: "width 380ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease",
                }}
                className="flex min-h-[28px] flex-col items-center justify-center text-center text-xs leading-tight text-white group-hover:text-primary"
              >
                {lines.map((line, i) => (
                  <span key={i} className="block whitespace-nowrap">
                    {line}
                  </span>
                ))}
              </span>
            )}
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent className="w-80 space-y-3 frosted border-white/15 text-foreground shadow-2xl">
        <div className="flex items-center gap-2">
          <Icon icon="fa6-solid:folder" width={16} height={16} className="block shrink-0 opacity-70" />
          <h4 className="truncate text-sm font-semibold">{name}</h4>
          <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium leading-none tabular-nums text-white/75">
            {links.length}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-1">
          {style !== "default" && (
            <button
              type="button"
              onClick={cycleSize}
              aria-label={`Change folder size (currently ${sizeLabel})`}
              title={`Cycle folder size (${sizeLabel})`}
              className={`flex h-7 items-center justify-center rounded-lg px-1.5 font-mono text-[10px] font-medium transition-colors hover:bg-white/10 ${
                isExpanded ? "text-primary" : "text-white/60"
              }`}
            >
              {sizeLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPreviewEnabled((prev) => !prev)}
            aria-pressed={previewEnabled}
            aria-label={previewEnabled ? "Hide folder preview" : "Show folder preview"}
            title={previewEnabled ? "Hide folder preview" : "Show folder preview"}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${
              previewEnabled ? "text-primary" : "text-white/60"
            }`}
          >
            <Icon icon="glyphs:columns-2-bold" width={15} height={15} className="block" />
          </button>
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-start gap-4">
          {links.map((child) => (
            <LinkTileVariantB
              key={child.id}
              link={child}
              style="compact"
              config={config}
              monitoringDetails={monitoringDetails}
              navigate={navigate}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
