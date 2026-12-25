import React, { startTransition } from "react";
import { useNavigate } from "react-router-dom";

import { SpotlightSearchDialog } from "@dashwise/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useApiQuery } from "@/hooks/useApiQuery";
import { queryKeys } from "@/lib/queryClient";
import useAuth from "@/context/useAuth";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { Icon as IconifyIcon } from "@iconify-icon/react";
import AppIcon from "@dashwise/app-icon";
import QRCode from "qrcode";
import { getFrequentlyUsedShortcutsAction, getHomeLinksAction, logShortcutUsageAction } from '@/lib/apiClient';
import { getRoutedLinkUrl } from "@/lib/linkRouting";
import { proxyIntegrationAction, updateShortcutAction } from '@/lib/apiClient';
import { searchDashwiseResources, type ResourceSearchShortcut } from "@/lib/resourceSearch";
import SdkShortcutActionDialog, {
  type SdkShortcutActionDefinition,
  type SdkShortcutResource,
} from "./SdkShortcutActionDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

// --- Types ---

type LinkItem = {
  id?: string;
  sourceId?: string;
  parentId?: string;
  icon?: string;
  linkGroup?: string;
  type?: string;
  integrationName?: string;
  name: string;
  url: string;
  tags?: string[];
  isBangAction?: boolean;
  bangEngineSlug?: string;
  bangEngineName?: string;
  isSearchEngine?: boolean;
  engineSlug?: string;
  isQrAction?: boolean;
  isPinned?: boolean;
  isDisabled?: boolean;
  actions?: Record<string, string>;
  parentIds?: string[];
  sdkResource?: SdkShortcutResource;
  sdkActions?: SdkShortcutActionDefinition[];
  proxyAction?: boolean;
  _section?: string;
};

const SDK_ACTION_ICONS: Record<string, string> = {
  openDetails: "fa6-solid:circle-info",
  toggle: "fa6-solid:toggle-on",
  turnOn: "fa6-solid:power-off",
  turnOff: "fa6-solid:power-off",
  setBrightness: "fa6-solid:sun",
  setColor: "fa6-solid:palette",
  enable: "fa6-solid:circle-check",
  disable: "fa6-solid:circle-xmark",
  trigger: "fa6-solid:play",
  setValue: "fa6-solid:sliders",
  press: "fa6-solid:hand-pointer",
  open: "fa6-solid:door-open",
  close: "fa6-solid:door-closed",
  stop: "fa6-solid:stop",
  lock: "fa6-solid:lock",
  unlock: "fa6-solid:unlock",
  setTemperature: "fa6-solid:temperature-half",
  start: "fa6-solid:play",
  pause: "fa6-solid:pause",
  cancel: "fa6-solid:xmark",
  increment: "fa6-solid:plus",
  decrement: "fa6-solid:minus",
  reset: "fa6-solid:rotate-left",
  execute: "fa6-solid:play",
  activate: "fa6-solid:bolt",
};
function getEnterActionLabel(item?: LinkItem) {
  if (!item) return "Select an item";
  if (item.url === "__sdk_resource__") {
    const toggleAction = item.sdkActions?.find((action) => action.id === "toggle");
    return toggleAction ? `${toggleAction.name} ${item.name}` : `More actions for ${item.name}`;
  }
  if (item.url === "__app_back__") return "Go back";
  if (item.url === "__qr_action__") return "Generate QR code";
  if (item.url === "__search_action__") return item.name;
  if (item.url === "__bang_search__") return `Search with ${item.bangEngineName ?? item.linkGroup ?? "engine"}`;
  if (item.url === "__forward_search__") return `Forward to ${item.bangEngineName ?? "search engine"}`;
  if (item.url === "__logout_action__") return "Log out";
  if (item.url === "__privacy_action__") return "Toggle privacy mode";
  if (item.url === "__toggle_theme__") return "Toggle theme";
  if (item.url === "__toggle_link_tile_layout__") return "Toggle link layout";
  if (item.url.startsWith("__engine_search__:")) return `Search with ${item.engineSlug ?? "engine"}`;
  if (item.url === "__proxy_action__" || item.url.toLowerCase().startsWith("shortcut:")) return `Run ${item.name}`;
  if (item.url.startsWith("app:")) return `Open ${item.name}`;
  return `Open ${item.name || "item"}`;
}

type SearchEngine = {
  icon?: string;
  name?: string;
  slug?: string;
  bang?: string;
  status?: string;
  url_home?: string;
  url_params?: string;
};

type IncomingShortcut = {
  id?: string;
  sourceId?: string;
  parentId?: string;
  name?: string;
  icon?: string;
  secondaryInfo?: string;
  type?: string;
  integrationName?: string;
  action?: string | ProxyAction | SdkResourceAction;
  url?: string;
  linkGroup?: string;
  tags?: string[];
  isPinned?: boolean;
  isDisabled?: boolean;
  actions?: Record<string, string> | SdkShortcutActionDefinition[];
  parentIds?: string[];
  integrationInstanceId?: string;
  collectionId?: string;
  resourceId?: string;
};

type ProxyAction = {
  type: string;
  url?: string;
  proxy?: boolean;
};

type SdkResourceAction = {
  type: "sdk-resource";
  instanceId: string;
  collectionId: string;
  resourceId: string;
};

type CommandBarProps = {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shortcuts: IncomingShortcut[];
  config: Record<string, any>;
};

function normalizeConfigLinks(input: IncomingShortcut[] = []): LinkItem[] {
  return input
    .filter((it) =>
      !it.isDisabled && (!it.type || it.type === "link" || it.type === "app" || it.type === "sdk-resource" ||
      it.type === "karakeepBookmark" || it.type === "jellyfinItem" ||
      it.type === "beszelItem" || it.type === "dashdotItem")
    )
    .map((it) => {
      const actionValue = it.action;
      let url = "";
      let proxyAction = false;

      if (actionValue && typeof actionValue === "object") {
        const actionType = String((actionValue as ProxyAction).type ?? "").trim().toLowerCase();
        if (actionType === "sdk-resource") {
          url = "__sdk_resource__";
        } else if (actionType === "post") {
          url = "__proxy_action__";
          proxyAction = true;
        } else if (actionType === "url") {
          url = String((actionValue as ProxyAction).url ?? "").trim();
        }
      } else {
        const action = (actionValue || "").toString().trim();

        if (action.toLowerCase().startsWith("post:")) {
          url = "__proxy_action__";
          proxyAction = true;
        } else if (action.toLowerCase().startsWith("logout:")) {
          url = "__logout_action__";
        } else if (action.toLowerCase().startsWith("privacy:")) {
          url = "__privacy_action__";
        } else if (action.toLowerCase().startsWith("theme:")) {
          url = "__toggle_theme__";
        } else if (action.toLowerCase().startsWith("link-tile-layout:")) {
          url = "__toggle_link_tile_layout__";
        } else if (action.toLowerCase() === "link") {
          url = "__source_link__";
        } else if (action.startsWith("url:")) {
          url = action.slice(4);
        } else if (action.startsWith("command:")) {
          url = action; // keep command: prefix
        } else {
          url = action || (it.url || "");
        }
      }

      let type;

      if (it.type === "karakeepBookmark") {
        type = "Karakeep";
      } else if (it.type === "jellyfinItem") {
        type = "Jellyfin";
      } else if (it.type === "app") {
        type = "App";
      } else if (it.type === "sdk-resource") {
        type = "Integration";
      } else if (it.type === "beszelItem") {
        type = "Beszel";
      } else if (it.type === "dashdotItem") {
        type = "Dashdot";
      } else {
        type = "Link";
      }

      return {
        id: it.id,
        sourceId: it.sourceId,
        parentId: (it as any).parentId,
        parentIds: it.parentIds,
        name: it.name || "",
        icon: it.icon || undefined,
        linkGroup: it.secondaryInfo || it.linkGroup || "",
        tags: it.tags || "",
        type,
        integrationName: it.integrationName,
        url,
        proxyAction,
        isPinned: it.isPinned,
        isDisabled: it.isDisabled,
        actions: Array.isArray(it.actions) ? undefined : it.actions ?? (it as any).secondaryActions,
        sdkActions: Array.isArray(it.actions) ? it.actions : undefined,
        sdkResource: it.type === "sdk-resource"
          ? {
            instanceId: it.integrationInstanceId ?? (actionValue as SdkResourceAction | undefined)?.instanceId ?? "",
            collectionId: it.collectionId ?? (actionValue as SdkResourceAction | undefined)?.collectionId ?? "",
            resourceId: it.resourceId ?? (actionValue as SdkResourceAction | undefined)?.resourceId ?? "",
          }
          : undefined,
      } as LinkItem;
    });
}

export default function CommandBar(
  { open, setOpen, shortcuts, config }: CommandBarProps,
) {
  const {
    user,
    token,
    logout,
    updateUserProperty,
    toggleTheme,
    toggleLinkTileLayout,
  } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const searchPreferences = user?.searchPreferences ?? {};
  const searchEngines: SearchEngine[] =
    (searchPreferences.searchEngines || []) as SearchEngine[];

  const links: LinkItem[] = React.useMemo(
    () => normalizeConfigLinks(shortcuts || []),
    [shortcuts],
  );

  React.useEffect(() => {
    if (!open) return;
    void getHomeLinksAction({ token: token ?? "" }).then((links) => {
      if (Array.isArray(links)) setHomeLinks(links as typeof homeLinks);
    }).catch(() => {});
  }, [open, token]);

  const defaultEngine = searchEngines.find((se) => se.status === "default") ||
    searchEngines.find((se) => se.status !== "disabled") ||
    searchEngines[0];

  const [clipboardText, setClipboardText] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [resourceResults, setResourceResults] = React.useState<ResourceSearchShortcut[]>([]);
  const [filtered, setFiltered] = React.useState<LinkItem[]>(links);
  const [currentAppId, setCurrentAppId] = React.useState<string | null>(null);
  const [activeFilter, setActiveFilter] = React.useState<string>("all");
  const [highlightIndex, setHighlightIndex] = React.useState(0);
  const [hasExplicitSelection, setHasExplicitSelection] = React.useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = React.useState("");
  const [qrCodeLoading, setQrCodeLoading] = React.useState(false);
  const [qrCodeError, setQrCodeError] = React.useState<string | null>(null);
  const [homeLinks, setHomeLinks] = React.useState<Array<{ id: string; url: string; secondaryUrls?: Array<{ url: string; routingRule: string }> }>>([]);
  const frequentlyUsedQuery = useApiQuery(
    [...queryKeys.links.search, "frequently-used"],
    getFrequentlyUsedShortcutsAction,
    { enabled: open },
  );
  const frequentlyUsedIds = React.useMemo(() => Array.isArray(frequentlyUsedQuery.data)
    ? frequentlyUsedQuery.data.map((item: { id: string }) => item.id)
    : [], [frequentlyUsedQuery.data]);
  const [actionsMenuOpen, setActionsMenuOpen] = React.useState(false);
  const [pendingSdkAction, setPendingSdkAction] = React.useState<{
    resource: SdkShortcutResource;
    action: SdkShortcutActionDefinition;
  } | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const value = query.trim();
    if (!open || !value || currentAppId || !token) {
      setResourceResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchDashwiseResources({ token }, value)
        .then((items) => { if (!cancelled) setResourceResults(items); })
        .catch(() => { if (!cancelled) setResourceResults([]); });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentAppId, open, query, token]);

  // Ref for the scrollable list container
  const listRef = React.useRef<HTMLDivElement | null>(null);

  // Refs for each action item
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  // open/close dialog
  React.useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 10);
      try {
        navigator.clipboard?.readText?.().then((text) => {
          if (text && text.trim().length > 0) {
            setClipboardText(text.trim());
          }
        }).catch(() => {/* ignore */});
      } catch (e) { /* ignore */ }
    } else {
      setQuery("");
      setFiltered(links);
      setCurrentAppId(null);
      setActiveFilter("all");
      setHighlightIndex(0);
      setHasExplicitSelection(false);
      setClipboardText("");
    }
  }, [open, links]);

  const filterPills = React.useMemo(() => {
    const base: Array<{ id: string; label: string }> = [
      { id: "all", label: "All" },
      { id: "apps", label: "Apps" },
      { id: "links", label: "Links" },
      { id: "settings", label: "Settings" },
    ];
    const seen = new Set(base.map((p) => p.label.toLowerCase()));
    for (const item of links) {
      const label = item.integrationName?.trim()
        || (item.type && !["Link", "App", "Shortcut"].includes(item.type) ? item.type.trim() : "");
      if (!label) continue;
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      base.push({ id: `integration:${key}`, label });
    }
    return base;
  }, [links]);

  const matchesFilter = React.useCallback((item: LinkItem, filterId: string) => {
    if (filterId === "all") return true;
    const isSettings = item.url.startsWith("/settings")
      || (Array.isArray(item.tags) && item.tags.some((t) => t.toLowerCase() === "settings"));
    const isApp = item.type === "App" || item.url.startsWith("app:");
    if (filterId === "apps") return isApp;
    if (filterId === "settings") return isSettings;
    if (filterId === "links") {
      return item.type === "Link" && !isSettings && !isApp && !item.url.startsWith("__");
    }
    if (filterId.startsWith("integration:")) {
      const target = filterId.slice("integration:".length);
      return item.integrationName?.trim().toLowerCase() === target
        || item.type?.trim().toLowerCase() === target;
    }
    return true;
  }, []);

  //item filtering
  React.useEffect(() => {
    const belongsToApp = (item: LinkItem, appId: string) =>
      item.parentIds?.includes(appId) || item.parentId === appId;
    const resourceLinks: LinkItem[] = resourceResults.map((item) => ({
      id: item.id,
      name: item.name,
      icon: item.icon,
      linkGroup: item.secondaryInfo,
      type: item.type,
      url: item.url,
      tags: item.tags,
      isPinned: item.isPinned,
      // Resource-backed results use the same normal link navigation action.
      sourceId: `resource:${item.id}`,
    }));
    const searchSource = query.trim() && !currentAppId
      ? [...links, ...resourceLinks.filter((item) => !links.some((link) => link.id === item.id))]
      : links;
    const baseVisibleLinks = currentAppId
      ? searchSource.filter((item) => belongsToApp(item, currentAppId))
      : searchSource.filter((item) => item.isPinned || (!item.parentId && !item.parentIds?.length));
    const visibleLinks = !currentAppId && activeFilter !== "all"
      ? baseVisibleLinks.filter((item) => matchesFilter(item, activeFilter))
      : baseVisibleLinks;

    const q = query.trim().toLowerCase();
    if (!q) {
      // Group: Pinned, Frequently Used, others
      const pinned = visibleLinks.filter((l) => l.isPinned);
      const frequentlyUsed = visibleLinks.filter(
        (l) => !l.isPinned && l.id && frequentlyUsedIds.includes(l.id)
      );
      const others = visibleLinks.filter(
        (l) => !l.isPinned && (!l.id || !frequentlyUsedIds.includes(l.id))
      );

      // We'll mark them with a transient section name for rendering
      const grouped = [
        ...pinned.map((l) => ({ ...l, _section: "Pinned" })),
        ...frequentlyUsed.map((l) => ({ ...l, _section: "Frequently Used" })),
        ...others.map((l) => ({ ...l, _section: "All" })),
      ];

      setFiltered(grouped);
      setHighlightIndex(0);
      setHasExplicitSelection(false);
      return;
    }

    const minMatchRatio = 0.5;
    const matchMode = "prefix";

    const queryWords = q.split(/\s+/).filter(Boolean);

    const results = visibleLinks
      .map((item) => {
        // turn tags into words: split on non-word chars so "foo-bar" -> ["foo","bar"]
        const searchableWords = [
          ...(item.tags ?? []),
          item.name,
          item.linkGroup,
          item.type,
          item.sourceId,
        ]
          .filter((value): value is string => typeof value === "string" && value.length > 0)
          .flatMap((value) => value.toLowerCase().split(/\W+/).filter(Boolean));

        // for each query word, find if it matches any tag word (count each query word at most once)
        let matchedQueryCount = 0;
        for (const qw of queryWords) {
          const matched = searchableWords.some((word) => {
            //if (matchMode === 'whole') return word === qw;
            if (matchMode === "prefix") return word.startsWith(qw);
            return word === qw;
          });
          if (matched) matchedQueryCount += 1;
        }

        const matchRatio = queryWords.length > 0
          ? matchedQueryCount / queryWords.length
          : 0;

        return { item, matchedQueryCount, matchRatio };
      })
      // drop weak matches below the threshold
      .filter(({ matchRatio }) => matchRatio >= minMatchRatio)
      // sort descending by ratio, then by raw matched count
      .sort((a, b) => {
        if (b.matchRatio !== a.matchRatio) return b.matchRatio - a.matchRatio;
        return b.matchedQueryCount - a.matchedQueryCount;
      })
      .map(({ item }) => item);

    setFiltered(results);
    setHighlightIndex(0);
    setHasExplicitSelection(false);
  }, [query, links, resourceResults, currentAppId, frequentlyUsedIds, activeFilter, matchesFilter]);

  const normalizedUrl = React.useMemo(() => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery || currentAppId || !isValidUrl(trimmedQuery)) {
      return "";
    }

    return trimmedQuery.startsWith("http")
      ? trimmedQuery
      : `https://${trimmedQuery}`;
  }, [currentAppId, query]);

  React.useEffect(() => {
    if (!normalizedUrl) {
      setQrCodeDataUrl("");
      setQrCodeLoading(false);
      setQrCodeError(null);
      return;
    }

    let cancelled = false;

    setQrCodeLoading(true);
    setQrCodeError(null);

    void QRCode.toDataURL(normalizedUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      scale: 8,
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrCodeDataUrl(dataUrl);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setQrCodeError(
            error instanceof Error ? error.message : String(error),
          );
          setQrCodeDataUrl("");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setQrCodeLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [normalizedUrl]);

  // parse bang: returns {slug, rest} or null
  const parseBang = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return null;

    const leadingMatch = trimmed.match(/^!(\w+)\s*(.*)$/s);
    if (leadingMatch) {
      return {
        slug: leadingMatch[1].toLowerCase(),
        rest: (leadingMatch[2] || "").trim(),
      };
    }

    const trailingMatch = trimmed.match(/^(.*\S)\s*!([A-Za-z0-9_]+)\s*$/s);
    if (trailingMatch) {
      return {
        slug: trailingMatch[2].toLowerCase(),
        rest: (trailingMatch[1] || "").trim(),
      };
    }

    return null;
  };

  // build actions; if a valid bang is present, add a bang action at the top, or advertise "go to url"
  const actions = React.useMemo(() => {
    const items = [...filtered];

    const trimmedQuery = query.trim();

    if (currentAppId) {
      items.unshift({
        id: "__app_back__",
        name: "Back",
        url: "__app_back__",
        icon: "fa6-solid:arrow-left",
        linkGroup: "Dashwise",
        type: "App",
      } as LinkItem);
    }

    // --- 1. Go to URL (only if valid URL) ---
    if (!currentAppId && isValidUrl(trimmedQuery)) {
      items.unshift({
        name: `Go to ${trimmedQuery}`,
        url: trimmedQuery.startsWith("http")
          ? trimmedQuery
          : `https://${trimmedQuery}`,
        icon: "/icons/faGlobe.svg", // globe icon
        linkGroup: "URL",
        type: "Go to URL",
      } as LinkItem);

      items.splice(1, 0, {
        name: `Generate QR code for ${trimmedQuery}`,
        url: "__qr_action__",
        icon: "fa6-solid:qrcode",
        linkGroup: "URL",
        type: "QR Code",
        isQrAction: true,
      } as LinkItem);
    }

    // --- 2. Bang search ---
    const parsed = parseBang(trimmedQuery);
    if (!currentAppId && parsed) {
      const engine = searchEngines.find((se) =>
        (se.slug || "").toLowerCase() === parsed.slug
      );
      const fallbackEngine = searchEngines.find((se) =>
        (se.slug || "").toLowerCase() ==
          searchPreferences.searchEngineShortcutFallback
      );
      if (engine) {
        items.unshift({
          name: `Search with ${engine.name} (${
            engine.slug ? "!" + engine.slug : ""
          })`,
          url: "__bang_search__",
          icon: engine.icon,
          linkGroup: engine.name,
          isBangAction: true,
          bangEngineSlug: engine.slug,
          bangEngineName: engine.name,
        } as LinkItem);
      } else if (fallbackEngine) {
        items.unshift({
          name: `Forward shortcut to ${fallbackEngine?.name}`,
          url: "__forward_search__",
          icon: fallbackEngine?.icon,
          linkGroup: "Dashwise",
          isBangAction: true,
          bangEngineSlug: fallbackEngine?.slug,
          bangEngineName: fallbackEngine?.name,
        } as LinkItem);
      }
    }

    // --- 3. Default search engine (only once) ---
    if (
      !currentAppId &&
      (!parsed ||
        !searchEngines.find((se) =>
          (se.slug || "").toLowerCase() === parsed.slug
        ))
    ) {
      items.push({
        name: `Search ${defaultEngine?.name || "web"}`,
        url: "__search_action__",
        icon: defaultEngine?.icon,
        linkGroup: defaultEngine?.name || "web",
        type: "Search",
      } as LinkItem);
    }

    // --- 4. All other engines except default ---
    (!currentAppId ? (searchEngines || []) : [])
      .filter((se) =>
        (se.status || "").toLowerCase() !== "disabled" &&
        se.slug !== defaultEngine?.slug
      )
      .forEach((se) => {
        items.push({
          name: `${se.name}${se.slug ? ` (!${se.slug})` : ""}`,
          url: `__engine_search__:${se.slug}`,
          icon: se.icon,
          linkGroup: se.name,
          type: "Search",
          isSearchEngine: true,
          engineSlug: se.slug,
        } as LinkItem);
      });

    return items;
  }, [filtered, defaultEngine, query, searchEngines, currentAppId]);

  const defaultHighlightIndex = actions.findIndex((action) => action.url !== "__app_back__");
  const activeHighlightIndex = hasExplicitSelection ? highlightIndex : defaultHighlightIndex;
  const selectedAction = actions[activeHighlightIndex];
  const enterActionLabel = getEnterActionLabel(selectedAction);
  const showQrPreview = Boolean(
    selectedAction?.url === "__qr_action__" || selectedAction?.isQrAction,
  );

  // Keep itemRefs array length in sync with actions length
  React.useEffect(() => {
    itemRefs.current = new Array(actions.length).fill(null);
  }, [actions.length]);

  // Scroll the highlighted item into view as the last visible item
  React.useEffect(() => {
    const el = itemRefs.current[activeHighlightIndex];
    if (!el || !listRef.current) return;

    try {
      el.scrollIntoView({
        behavior: "smooth",
        block: "end",
        inline: "nearest",
      });
    } catch {
      el.scrollIntoView(false);
    }
  }, [activeHighlightIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const actionsCount = actions.length;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && selectedAction?.id) {
      e.preventDefault();
      e.stopPropagation();
      setActionsMenuOpen(true);
      return;
    }
    if (e.key === "*" && selectedAction?.id) {
      e.preventDefault();
      setActionsMenuOpen(true);
      return;
    }
    if (e.key === "Tab" && !currentAppId && filterPills.length > 1) {
      e.preventDefault();
      const idx = filterPills.findIndex((p) => p.id === activeFilter);
      const nextIdx = e.shiftKey
        ? (idx <= 0 ? filterPills.length - 1 : idx - 1)
        : (idx + 1) % filterPills.length;
      setActiveFilter(filterPills[nextIdx].id);
      return;
    }
    if (e.key === "Tab" && !query && clipboardText) {
      e.preventDefault();
      setQuery(clipboardText);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (actionsCount === 0) return;
      setHighlightIndex(activeHighlightIndex < 0 ? 0 : (activeHighlightIndex + 1) % actionsCount);
      setHasExplicitSelection(true);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (actionsCount === 0) return;
      setHighlightIndex(activeHighlightIndex < 0 ? actionsCount - 1 : (activeHighlightIndex - 1 + actionsCount) % actionsCount);
      setHasExplicitSelection(true);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeHighlightIndex >= 0) triggerAction(activeHighlightIndex);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  function triggerAction(index: number) {
    const a = actions[index];
    if (!a) return;

    if (a.url === "__app_back__") {
      setCurrentAppId(null);
      setQuery("");
    } else if (a.url?.startsWith("app:")) {
      const appId = a.url.slice(4);
      setCurrentAppId(appId || null);
      setQuery("");
      setHighlightIndex(0);
    } else if (a.url === "__bang_search__") {
      openBangSearch(query, a.bangEngineSlug);
    } else if (a.url === "__forward_search__") {
      openBangSearch(`!${a.bangEngineSlug + "" + query}`, a.bangEngineSlug);
    } else if (a.url === "__search_action__") {
      openSearch(query);
    } else if (a.url === "__qr_action__") {
      return;
    } else if (a.url === "__sdk_resource__") {
      const toggleAction = a.sdkActions?.find((action) => action.id === "toggle");
      if (toggleAction && a.sdkResource) {
        setPendingSdkAction({ resource: a.sdkResource, action: toggleAction });
      } else {
        setActionsMenuOpen(true);
      }
    } else if (a.url === "__source_link__") {
      const sourceLink = a.sourceId && homeLinks.find((link) => link.id === a.sourceId);
      if (sourceLink) openUrl(getRoutedLinkUrl(sourceLink), config?.global?.linkOpenBehaviour);
      else setOpen(false);
    } else if (a.url === "__proxy_action__") {
      logShortcutUsage(a);
      void triggerProxyAction(a);
    } else if (a.url.toLowerCase().startsWith("shortcut:")) {
      logShortcutUsage(a);
      void triggerProxyAction(a);
    } else if (a.url === "__logout_action__") {
      logShortcutUsage(a);
      logout();
      setOpen(false);
    } else if (a.url === "__privacy_action__") {
      logShortcutUsage(a);
      void togglePrivacyMode();
    } else if (a.url === "__toggle_theme__") {
      logShortcutUsage(a);
      void toggleThemePreference();
    } else if (a.url === "__toggle_link_tile_layout__") {
      logShortcutUsage(a);
      void toggleLinkTileLayoutPreference();
    } else if (a.url.startsWith("__engine_search__:")) {
      const slug = a.url.split(":", 2)[1];
      openEngineSearch(slug, query);
    } else if (a.url.startsWith("command:")) {
      logShortcutUsage(a);
      openCommandClient(a.url);
    } else {
      logShortcutUsage(a);
      openUrl(a.url, config?.global?.linkOpenBehaviour);
    }
  }

  async function togglePrivacyMode() {
    const privacyMode = user?.searchPreferences?.privacyMode === true;

    try {
      await updateUserProperty("searchPreferences", {
        ...user?.searchPreferences,
        privacyMode: !privacyMode,
      });
    } catch (error) {
      console.error("Failed to toggle dashboard privacy mode:", error);
    } finally {
      setOpen(false);
    }
  }

  async function toggleThemePreference() {
    try {
      await toggleTheme();
    } catch (error) {
      console.error("Failed to toggle theme:", error);
    } finally {
      setOpen(false);
    }
  }

  async function toggleLinkTileLayoutPreference() {
    try {
      await toggleLinkTileLayout();
    } catch (error) {
      console.error("Failed to toggle link tile layout:", error);
    } finally {
      setOpen(false);
    }
  }

  function logShortcutUsage(item?: LinkItem) {
    if (!token || !item?.id) return;
    void logShortcutUsageAction({ token }, item.id, new Date().toISOString()).catch(() => {});
  }

  async function triggerProxyAction(item: LinkItem) {
    if (!token || !item?.id) {
      setOpen(false);
      return;
    }

    try {
      await proxyIntegrationAction({ token }, item.id);
    } catch (err) {
      console.error("Failed to run proxy action", err);
    } finally {
      setOpen(false);
    }
  }

  function openUrl(
    url: string,
    method: "newtab" | "sametab" | null = "sametab",
  ) {
    if (!url) return;
    if (url.startsWith("/") && !url.startsWith("//") && method !== "newtab") {
      setOpen(false);
      startTransition(() => {
        navigate(url);
      });
      return;
    }
    let target: "_self" | "_blank" = "_self";
    if (method === "newtab") {
      target = "_blank";
    }
    window.open(url, target);
    setOpen(false);
  }

  function openSearch(q: string) {
    const engine = defaultEngine;
    if (!engine) return;
    const template = engine.url_params || engine.url_home || "";
    const searchUrl = template.replace("%s", encodeURIComponent(q || ""));
    if (!searchUrl) return;
    openUrl(searchUrl, config?.global?.linkOpenBehaviour ?? "sametab");
  }

  function openBangSearch(q: string, slug?: string) {
    if (!slug) return;
    const parsed = parseBang(q);
    const terms = parsed ? parsed.rest : "";
    const engine = searchEngines.find((se) =>
      (se.slug || "").toLowerCase() === (slug || "").toLowerCase()
    );
    if (!engine) return;
    const template = engine.url_params || engine.url_home || "";
    const searchUrl = template.replace("%s", encodeURIComponent(terms || ""));
    if (!searchUrl) return;
    openUrl(searchUrl, config?.global?.linkOpenBehaviour ?? "sametab");
  }

  function openEngineSearch(slug?: string, q?: string) {
    if (!slug) return;
    const engine = searchEngines.find((se) =>
      (se.slug || "").toLowerCase() === (slug || "").toLowerCase()
    );
    if (!engine) return;
    const template = engine.url_params || engine.url_home || "";
    const searchUrl = template.replace(
      "%s",
      encodeURIComponent((q || "").trim()),
    );
    if (!searchUrl) return;
    openUrl(searchUrl, config?.global?.linkOpenBehaviour ?? "sametab");
  }

  function openCommandClient(url: string) {
    try {
      const schemeUrl = url.startsWith("command://")
        ? url
        : url.startsWith("command:")
        ? url.replace("command:", "client://")
        : url;
      window.location.href = schemeUrl;
    } catch {
      // noop
    } finally {
      setOpen(false);
    }
  }

  const selectedShortcut = selectedAction?.id && !selectedAction.id.startsWith("__")
    ? selectedAction
    : null;

  function secondaryLink(value: string) {
    const trimmed = value.trim();
    if (trimmed.toLowerCase().startsWith("link:")) return trimmed.slice(5).trim();
    if (trimmed.toLowerCase().startsWith("url:")) return trimmed.slice(4).trim();
    return "";
  }

  async function refreshShortcutCache() {
    await queryClient.invalidateQueries({ queryKey: ["api", token, "links", "search"] });
  }

  async function runSecondaryAction(value: string, label: string) {
    if (!selectedShortcut) return;
    const normalizedLabel = label.toLowerCase();
    if (
      normalizedLabel.includes("favorite") ||
      normalizedLabel.includes("favourite") ||
      normalizedLabel.includes("root shortcuts")
    ) {
      if (!token || !selectedShortcut.id) return;
      const shortcutId = selectedShortcut.id;
      const previousPinned = Boolean(selectedShortcut.isPinned);
      const nextPinned = !previousPinned;
      const updateVisibleShortcut = (isPinned: boolean) => {
        setFiltered((items) => items.map((item) => item.id === shortcutId ? { ...item, isPinned } : item));
      };
      const updateCachedShortcut = (isPinned: boolean) => {
        queryClient.setQueryData<IncomingShortcut[]>(["api", token, "links", "search"], (items) =>
          Array.isArray(items)
            ? items.map((item) => item.id === shortcutId ? { ...item, isPinned } : item)
            : items,
        );
      };

      // Optimistically update the UI and cached shortcut before persisting.
      updateVisibleShortcut(nextPinned);
      updateCachedShortcut(nextPinned);
      setActionsMenuOpen(false);

      try {
        await updateShortcutAction({ token }, shortcutId, { isPinned: nextPinned });
        await refreshShortcutCache();
      } catch (error) {
        updateVisibleShortcut(previousPinned);
        updateCachedShortcut(previousPinned);
        console.error("Failed to update shortcut favourite", error);
      }
      return;
    }
    if (normalizedLabel.includes("root") || normalizedLabel.includes("app")) {
      if (!token || !selectedShortcut.id || !currentAppId) return;
      await updateShortcutAction({ token }, selectedShortcut.id, { app: null });
      await refreshShortcutCache();
      setActionsMenuOpen(false);
      setCurrentAppId(null);
      return;
    }
    if (normalizedLabel.includes("copy")) {
      const sourceLink = selectedShortcut.sourceId && homeLinks.find((link) => link.id === selectedShortcut.sourceId);
      const link = selectedShortcut.url === "__source_link__" && sourceLink
        ? getRoutedLinkUrl(sourceLink)
        : selectedShortcut.url;
      if (link && !link.startsWith("__")) await navigator.clipboard?.writeText(link);
      setActionsMenuOpen(false);
      return;
    }
    if (normalizedLabel.includes("hide") || normalizedLabel.includes("disable")) {
      if (!token || !selectedShortcut.id) return;
      await updateShortcutAction({ token }, selectedShortcut.id, { isDisabled: true });
      await refreshShortcutCache();
      setActionsMenuOpen(false);
      setFiltered((items) => items.filter((item) => item.id !== selectedShortcut.id));
      return;
    }
    const link = secondaryLink(value);
    if (link) {
      openUrl(link, config?.global?.linkOpenBehaviour);
      return;
    }
    if (value.trim().startsWith("command:")) openCommandClient(value.trim());
  }

  return (
    <>
    <SpotlightSearchDialog open={open} onOpenChange={setOpen}>
      <div className="flex min-w-0 flex-col">
        <div className="flex h-14 min-w-0 items-center px-3">
          <div className="relative flex h-10 min-w-0 flex-1 items-center gap-3 rounded-full frosted px-3">
            <input
              ref={inputRef}
              value={query}
              type="text"
              name="dashwise-search"
              data-form-type="other"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={clipboardText && !query
                ? ""
                : "Search your links, integrations, or press Enter to search the web..."}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="relative z-10 h-full min-w-0 flex-1 border-none bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground/50 focus:outline-none"
              aria-label="Command search"
            />
            {!query && clipboardText && (
              <div className="pointer-events-none absolute inset-y-0 left-4 z-0 flex items-center text-foreground/50">
                <span className="max-w-[40vw] truncate">{clipboardText}</span>
                <span className="ml-2 shrink-0 rounded border border-white/25 px-1.5 py-0.5 text-[10px] text-foreground/70">
                  Tab
                </span>
              </div>
            )}
            {query && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      inputRef.current?.focus();
                    }}
                    className="shrink-0 rounded-full p-2 text-foreground/65 transition-colors hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Delete Input"
                  >
                    <IconifyIcon icon="mynaui:delete-solid" className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Delete Input</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
        {!currentAppId && (
          <div
            role="tablist"
            aria-label="Filter shortcuts by type"
            className="flex items-center gap-1.5 overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {filterPills.map((pill) => {
              const active = activeFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveFilter(pill.id);
                    inputRef.current?.focus();
                  }}
                  className={
                    active
                      ? "shrink-0 rounded-full border border-transparent bg-foreground/90 px-3 py-1 text-xs font-medium text-background shadow-sm transition-colors"
                      : "shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-foreground/85 transition-colors hover:bg-white/15 hover:text-foreground"
                  }
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

        <div
          className={`grid min-h-0 gap-3 px-1.5 py-2 ${
            showQrPreview
              ? "lg:grid-cols-[minmax(0,1fr)_14rem]"
              : "lg:grid-cols-1"
          }`}
        >
          <div ref={listRef} className="h-full min-h-0 overflow-auto overscroll-contain px-1 pb-14 scrollbar-thin">
            {actions.map((item, index) => {
              const isSearchAction = item.url === "__search_action__";
              const isBangAction = item.url === "__bang_search__" ||
                item.isBangAction;
              const isQrAction = item.url === "__qr_action__" ||
                item.isQrAction;
              const isCommand = !isSearchAction && !isBangAction &&
                item.url?.startsWith("command:");
              const isHighlighted = activeHighlightIndex === index;

              const showSectionHeader = !query && item._section &&
                (index === 0 || actions[index - 1]?._section !== item._section);

              return (
                <React.Fragment key={item.url + item.name + index}>
                  {showSectionHeader && (
                    <div className="mt-1 px-2 py-1.5 text-xs font-semibold text-foreground/60">
                      {item._section}
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      itemRefs.current[index] = el;
                    }}
                    onClick={() => {
                      if (activeHighlightIndex === index) {
                        triggerAction(index);
                        return;
                      }
                      setHighlightIndex(index);
                      setHasExplicitSelection(true);
                    }}
                    className={`mx-0.5 flex w-[calc(100%-0.25rem)] items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors ${
                      isHighlighted
                        ? "bg-white/20 text-white shadow-sm"
                        : "text-foreground hover:bg-white/10"
                    }`}
                  >
                    <div
                      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white/15"
                    >
                    {item.icon
                      ? (
                        <AppIcon
                          source={item.icon}
                          size={16}
                          className="w-4 h-4"
                          imageClassName="w-4 h-4 object-contain"
                          iconClassName="text-sm"
                        />
                      )
                      : isQrAction
                      ? (
                        <IconifyIcon
                          icon="fa6-solid:qrcode"
                          className="text-xs"
                        />
                      )
                      : isValidUrl(item.url)
                      ? (
                        <IconifyIcon
                          icon="fa6-solid:globe"
                          className="text-xs"
                        />
                      )
                      : <div className="w-4 h-4 bg-gray-300 rounded-sm" />}
                  </div>
                  <div className="flex min-w-0 flex-1 items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                      <div className="min-w-0 shrink truncate text-sm font-medium">
                        {item.name}
                      </div>

                      <span className="max-w-[30%] shrink-0 truncate text-xs text-foreground/55">
                        {item.linkGroup || ""}
                      </span>
                    </div>

                    <div className="ml-3 whitespace-nowrap text-xs text-foreground/60">
                      {isCommand
                        ? <span className="italic">use client</span>
                        : <span>{item.integrationName || item.type}</span>}
                    </div>
                  </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {showQrPreview
            ? (
              <aside className="min-h-56 p-0">
                <div className="mb-3">
                  <div className="text-sm font-medium text-white">
                    Generated QR Code
                  </div>
                  <div className="text-xs text-white/45">
                    {normalizedUrl}
                  </div>
                </div>

                <div className="flex min-h-40 items-center justify-center p-0">
                  {qrCodeLoading
                    ? (
                      <div className="text-sm text-white/55">
                        Generating QR code...
                      </div>
                    )
                    : qrCodeError
                    ? (
                      <div className="max-w-xs text-center text-sm text-red-300">
                        {qrCodeError}
                      </div>
                    )
                    : qrCodeDataUrl
                    ? (
                      <img
                        src={qrCodeDataUrl}
                        alt={`QR code for ${normalizedUrl}`}
                        className="h-48 w-48 rounded-xl bg-white p-3"
                      />
                    )
                    : (
                      <div className="max-w-xs text-center text-sm text-white/45">
                        The QR code will appear here after you enter a valid
                        link.
                      </div>
                    )}
                </div>
              </aside>
            )
            : null}
        </div>

        <section className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/25 via-black/10 to-transparent px-4 pb-2 pt-4">
          <div className="grid min-h-12 grid-cols-3 items-center text-xs text-foreground/70">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full frosted px-3 py-1.5 justify-self-start transition-colors hover:text-foreground"
            >
              <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] px-1 text-[10px] text-foreground/80">esc</kbd>
              Close
            </button>
            <span className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full frosted px-3 py-1.5 justify-self-center">
              <span className="max-w-[34vw] truncate" title={enterActionLabel}>{enterActionLabel}</span>
              <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] px-1 text-[10px] text-foreground/80">↵</kbd>
            </span>
            {selectedShortcut && (
              <DropdownMenu open={actionsMenuOpen} onOpenChange={setActionsMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full frosted px-3 py-1.5 text-foreground/80 transition-colors hover:text-primary justify-self-end">
                    <IconifyIcon icon="glyphs:arrow-external-bold" />
                    More Actions
                    <kbd className="inline-flex h-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] px-1.5 text-[10px] text-foreground/80">(*)</kbd>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="frosted min-w-56 text-foreground">
                  <DropdownMenuLabel>{selectedShortcut.name}</DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-white/15" />
                  <DropdownMenuItem onSelect={() => void runSecondaryAction("", selectedShortcut.isPinned ? "Remove from root shortcuts" : "Pin to root shortcuts")}>
                    <IconifyIcon icon={selectedShortcut.isPinned ? "fa6-solid:star" : "fa6-regular:star"} />
                    {selectedShortcut.isPinned ? "Remove from root shortcuts" : "Pin to root shortcuts"}
                    <DropdownMenuShortcut>F</DropdownMenuShortcut>
                  </DropdownMenuItem>
                  {!selectedShortcut.sdkResource && <>
                    {currentAppId && <DropdownMenuItem onSelect={() => void runSecondaryAction("", "Add shortcut to root shortcuts")}>
                      <IconifyIcon icon="fa6-solid:house" />
                      Add shortcut to root shortcuts
                    </DropdownMenuItem>}
                    <DropdownMenuItem onSelect={() => void runSecondaryAction("", "Copy link")}>
                      <IconifyIcon icon="fa6-solid:copy" />
                      Copy link
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void runSecondaryAction("", "Hide/disable shortcut")}>
                      <IconifyIcon icon="fa6-solid:eye-slash" />
                      Hide/disable shortcut
                    </DropdownMenuItem>
                  </>}
                  {selectedShortcut.sdkActions?.map((action) => (
                    <DropdownMenuItem
                      key={action.id}
                      onSelect={() => {
                        if (!selectedShortcut.sdkResource?.instanceId || !selectedShortcut.sdkResource.collectionId || !selectedShortcut.sdkResource.resourceId) return;
                        setActionsMenuOpen(false);
                        setPendingSdkAction({ resource: selectedShortcut.sdkResource, action });
                      }}
                    >
                      <IconifyIcon icon={SDK_ACTION_ICONS[action.id] ?? "fa6-solid:bolt"} />
                      {action.name}
                    </DropdownMenuItem>
                  ))}
                  {Object.entries(selectedShortcut.actions ?? {}).map(([label, value]) => (
                    <DropdownMenuItem key={label} onSelect={() => void runSecondaryAction(value, label)}>
                      <IconifyIcon icon="fa6-solid:bolt" />
                      {label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {!selectedShortcut && <span className="justify-self-end" />}
          </div>
        </section>
    </SpotlightSearchDialog>
    <SdkShortcutActionDialog
      open={Boolean(pendingSdkAction)}
      onOpenChange={(isOpen) => { if (!isOpen) setPendingSdkAction(null); }}
      resource={pendingSdkAction?.resource ?? null}
      action={pendingSdkAction?.action ?? null}
      onComplete={refreshShortcutCache}
    />
    </>
  );
}

function isValidUrl(url?: string) {
  if (!url) return false;

  try {
    let withScheme = url;

    // if no scheme, assume https://
    if (!url.match(/^\w+:\/\//)) {
      withScheme = `https://${url}`;
    }

    const parsed = new URL(withScheme);

    // hostname must exist and contain at least one dot (e.g., example.com)
    if (!parsed.hostname || !parsed.hostname.includes(".")) return false;

    return true;
  } catch {
    return false;
  }
}
