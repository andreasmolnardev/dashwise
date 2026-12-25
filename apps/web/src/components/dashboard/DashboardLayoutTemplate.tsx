"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AddToPageModal } from "./AddToPageModal";
import { EditPageLayoutModal } from "./EditPageLayoutModal";
import { EditWidgetModal } from "./EditWidgetModal";
import { buildPageConfigPatch, createWidgetId, enabledColumnsFromTemplate, flattenWidgetCatalog, inferTemplateFromColumns, moveItem, normalizeColumns, readClockGlanceables, type ColumnWidget, type TemplateId, type WidgetCatalogItem, type WidgetDefinition } from "@/components/settings/pages/utils";
import { MaterialSymbolsIcon } from "@dashwise/ui";
import PagesTabs from "../PagesTabs";
import SearchBar from "../widgets/SearchBar";
import QuickLaunchPopover from "./QuickLaunchPopover";
import useAuth from "@/context/useAuth";
import { useActivity } from "@/context/ActivityContext";
import { getPageIntegrationDataAction, getUserWidgetsAction, updatePageConfigAction } from '@/lib/apiClient';
import { renderWidget } from "../widgets/Widget";
import PageNotFound from "../errorPages/PageNotFound";
import { primePageIntegrationConsumerCache, registerPageIntegrationSession, updatePageIntegrationConsumerCache } from "@/lib/pageIntegrationDataCache";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const COLUMN_ORDER = ["left", "middle", "right"] as const;
type Column = (typeof COLUMN_ORDER)[number];
type WidgetSize = "auto" | "compact" | "tall";

type WidgetMenuState = {
    refreshVersion: number;
    size: WidgetSize;
    blurred: boolean;
    menuOpen: boolean;
    resizing?: boolean;
    customHeight?: number;
};

function hasWidgetProperties(config: Record<string, any>) {
    const ignored = new Set(["className", "height", "index", "configKey", "input", "properties"]);
    return Object.keys(config).some((key) => !ignored.has(key)) ||
        Object.keys(config.input ?? {}).length > 0 ||
        Object.keys(config.properties ?? {}).some((key) => !ignored.has(key));
}

function resolveWidgetDimension(value: unknown) {
    if (typeof value === "number" && Number.isFinite(value)) {
        return `${value}px`;
    }

    if (typeof value === "string" && value.trim()) {
        const normalized = value.trim();
        return normalized.startsWith("$")
            ? `var(--layout-${normalized.slice(1)})`
            : normalized;
    }

    return undefined;
}

const WIDGET_SIZE_CLASSNAME: Record<WidgetSize, string> = {
    auto: "",
    compact: "h-[180px] overflow-hidden rounded-xl",
    tall: "h-[360px] overflow-hidden rounded-xl",
};

const PRIVACY_RANDOM_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const PRIVACY_TEXT_ATTRIBUTES = ["alt", "aria-label", "placeholder", "title", "value"];
const PRIVACY_CLONE_THROTTLE_MS = 250;

type FrameDisplayRules = {
    showButton?: boolean;
    inactivityTimeout?: number;
    inactivityPageId?: string;
    manualPageId?: string;
};

function readFrameDisplayRules(globalConfig: Record<string, any> | undefined): FrameDisplayRules {
    let deviceConfig: Record<string, any> = {};
    if (typeof window !== "undefined") {
        try {
            const stored = window.localStorage.getItem("dashwise_screensaver_device_rules");
            const parsed = stored ? JSON.parse(stored) : null;
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                deviceConfig = parsed;
            }
        } catch {
            deviceConfig = {};
        }
    }

    const globalDisplay = globalConfig?.displayRules ?? {};
    const deviceDisplay = deviceConfig.displayRules ?? {};
    return {
        showButton: deviceConfig.showButton ?? globalConfig?.showButton,
        inactivityTimeout: deviceConfig.inactivityTimeout ?? globalConfig?.inactivityTimeout,
        inactivityPageId: deviceDisplay.inactivityPageId ?? globalDisplay.inactivityPageId ?? "frame",
        manualPageId: deviceDisplay.manualPageId ?? globalDisplay.manualPageId ?? "frame",
    };
}

function frameRoute(frameId?: string) {
    const target = frameId?.trim() || "frame";
    return target === "frame" ? "/frame" : `/frame?frameId=${encodeURIComponent(target)}`;
}

function randomPrivacyString(length: number) {
    const safeLength = Math.max(1, length);
    const values = new Uint32Array(safeLength);

    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        crypto.getRandomValues(values);
        return Array.from(values, (value) =>
            PRIVACY_RANDOM_CHARS[value % PRIVACY_RANDOM_CHARS.length],
        ).join("");
    }

    return Array.from(
        { length: safeLength },
        () => PRIVACY_RANDOM_CHARS[Math.floor(Math.random() * PRIVACY_RANDOM_CHARS.length)],
    ).join("");
}

function randomizePrivacyText(value: string) {
    return value.replace(/\S+/g, (token) => randomPrivacyString(token.length));
}

function sanitizePrivacyClone(root: HTMLElement, targetSelector?: string) {
    const privacyRoots = targetSelector
        ? Array.from(root.querySelectorAll<HTMLElement>(targetSelector))
        : [root];

    for (const privacyRoot of privacyRoots) {
        const textWalker = document.createTreeWalker(privacyRoot, NodeFilter.SHOW_TEXT);
        const textNodes: Text[] = [];
        let currentNode = textWalker.nextNode();

        while (currentNode) {
            const textNode = currentNode as Text;
            const parentTagName = textNode.parentElement?.tagName;
            if (
                textNode.nodeValue?.trim() &&
                parentTagName !== "SCRIPT" &&
                parentTagName !== "STYLE" &&
                parentTagName !== "NOSCRIPT"
            ) {
                textNodes.push(textNode);
            }
            currentNode = textWalker.nextNode();
        }

        for (const textNode of textNodes) {
            const randomizedText = randomizePrivacyText(textNode.nodeValue ?? "");
            textNode.nodeValue = randomizedText;

            const parent = textNode.parentElement;
            if (!parent) {
                continue;
            }

            if (parent.namespaceURI === "http://www.w3.org/2000/svg") {
                if (["text", "tspan"].includes(parent.tagName.toLowerCase())) {
                    parent.style.filter = "blur(3px)";
                }
                continue;
            }

            const textSpan = document.createElement("span");
            textSpan.textContent = randomizedText;
            textSpan.style.filter = "blur(3px)";
            textNode.replaceWith(textSpan);
        }

        const elements = [privacyRoot, ...Array.from(privacyRoot.querySelectorAll<HTMLElement>("*"))];
        for (const element of elements) {
            for (const attribute of PRIVACY_TEXT_ATTRIBUTES) {
                const value = element.getAttribute(attribute);
                if (value?.trim()) element.setAttribute(attribute, randomizePrivacyText(value));
            }

            if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
                if (element.value.trim()) element.value = randomizePrivacyText(element.value);
            }
        }
    }

    for (const element of [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))]) {
        element.removeAttribute("id");
    }
    root.setAttribute("aria-hidden", "true");
}

function WidgetPrivacyOverlay({
    sourceId,
    refreshVersion,
    targetSelector,
}: {
    sourceId: string;
    refreshVersion: number;
    targetSelector?: string;
}) {
    const cloneHostRef = useRef<HTMLDivElement | null>(null);

    useLayoutEffect(() => {
        const source = document.getElementById(sourceId);
        const cloneHost = cloneHostRef.current;
        if (!source || !cloneHost) return;

        let frameId: number | null = null;
        let throttleTimer: ReturnType<typeof setTimeout> | null = null;

        const renderPrivacyClone = () => {
            cloneHost.replaceChildren();
            const clone = source.cloneNode(true) as HTMLDivElement;
            clone.style.visibility = "visible";
            clone.style.width = "100%";
            clone.style.height = "100%";
            clone.style.overflow = "hidden";
            clone.style.userSelect = "none";
            sanitizePrivacyClone(clone, targetSelector);
            cloneHost.appendChild(clone);
        };

        const schedulePrivacyClone = () => {
            if (throttleTimer !== null || frameId !== null) return;
            throttleTimer = setTimeout(() => {
                throttleTimer = null;
                frameId = requestAnimationFrame(() => {
                    frameId = null;
                    renderPrivacyClone();
                });
            }, PRIVACY_CLONE_THROTTLE_MS);
        };

        renderPrivacyClone();
        const observer = new MutationObserver(schedulePrivacyClone);
        observer.observe(source, {
            attributes: true,
            childList: true,
            characterData: true,
            subtree: true,
        });

        return () => {
            observer.disconnect();
            if (throttleTimer !== null) clearTimeout(throttleTimer);
            if (frameId !== null) cancelAnimationFrame(frameId);
            cloneHost.replaceChildren();
        };
    }, [refreshVersion, sourceId, targetSelector]);

    return (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl">
            <div ref={cloneHostRef} className="absolute inset-0 overflow-hidden" />
        </div>
    );
}

const COLUMN_CLASSNAME: Record<Column, string> = {
    left:
        "flex-shrink-0 w-full snap-start md:w-auto md:basis-auto space-y-2 overflow-y-visible min-w-0 min-h-0 h-fit p-1",
    middle:
        "flex-shrink-0 w-full snap-start md:w-auto md:basis-auto space-y-2 overflow-x-hidden min-w-0 min-h-0 h-fit p-1",
    right:
        "flex-shrink-0 w-full snap-start md:w-auto md:basis-auto space-y-2 overflow-y-visible min-w-0 min-h-0 h-fit p-1",
};

const COLUMN_PANEL_IDS: Record<Column, string | undefined> = {
    left: "left-widget-panel",
    middle: undefined,
    right: "right-widget-panel",
};

function sortWidgetEntries(entries: Record<string, any>) {
    return Object.entries(entries).sort(
        ([leftKey, leftValue], [rightKey, rightValue]) => {
            const leftIndex =
                typeof leftValue?.index === "number" &&
                    Number.isFinite(leftValue.index)
                    ? leftValue.index
                    : Number.MAX_SAFE_INTEGER;
            const rightIndex =
                typeof rightValue?.index === "number" &&
                    Number.isFinite(rightValue.index)
                    ? rightValue.index
                    : Number.MAX_SAFE_INTEGER;

            if (leftIndex !== rightIndex) return leftIndex - rightIndex;
            return leftKey.localeCompare(rightKey);
        },
    );
}

function EditableColumn({ column, children, empty }: { column: Column; children: ReactNode; empty: boolean }) {
    const { setNodeRef, isOver } = useDroppable({ id: `column:${column}` });
    return <div ref={setNodeRef} className="min-h-12">{children}{empty && <div className={`animate-in fade-in zoom-in-95 duration-200 rounded-xl border border-dashed border-white/20 p-4 text-center text-xs text-white/50 ${isOver ? "bg-white/10" : ""}`}>Drop a widget here</div>}</div>;
}

function EditableWidget({ widget, name, onEdit, onDelete, children }: { widget: ColumnWidget; name: string; onEdit: () => void; onDelete: () => void; children: ReactNode }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id });
    return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : undefined }}>
        <div className="frosted animate-in fade-in slide-in-from-top-1 zoom-in-95 duration-200 mb-1 flex h-8 items-center gap-1 rounded-lg px-2 text-sm">
            <button type="button" aria-label={`Move ${name}`} className="cursor-grab touch-none" {...attributes} {...listeners}><MaterialSymbolsIcon name="drag_indicator" size={18} /></button>
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <button type="button" aria-label={`Edit ${name}`} onClick={onEdit}><MaterialSymbolsIcon name="edit" size={17} /></button>
            <button type="button" aria-label={`Delete ${name}`} onClick={onDelete}><MaterialSymbolsIcon name="delete" size={17} /></button>
        </div>{children}
    </div>;
}

export default function DashboardLayoutTemplate({
    config,
    pageName,
    isLoading = false,
}: {
    config: Record<string, any> | null;
    pageName?: string;
    isLoading?: boolean;
}) {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { token, user, withAuth } = useAuth();
    const { subscribePageWidgets } = useActivity();
    const [frameRules, setFrameRules] = useState<FrameDisplayRules>(() =>
        readFrameDisplayRules(user?.screensaverPreferences as Record<string, any> | undefined),
    );
    const openFromURL = searchParams.get("search") === "1";
    const [editing, setEditing] = useState(searchParams.get("edit") === "1");
    const [addOpen, setAddOpen] = useState(false);
    const [layoutOpen, setLayoutOpen] = useState(false);
    const [saveError, setSaveError] = useState(false);
    const [editingWidgetId, setEditingWidgetId] = useState<string | null>(null);
    const [catalog, setCatalog] = useState<WidgetCatalogItem[]>([]);
    const [template, setTemplate] = useState<TemplateId>(() => config?.template ?? inferTemplateFromColumns(config?.columns));
    const [editableColumns, setEditableColumns] = useState(() => normalizeColumns(config));
    const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
    const handledWidgetRequest = useRef<string | null>(null);
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
    const enabledColumns = enabledColumnsFromTemplate(template);
    const isModern = template === "modern";

    useEffect(() => {
        setTemplate(config?.template ?? inferTemplateFromColumns(config?.columns));
        setEditableColumns(normalizeColumns(config));
    }, [config, pageName]);
    useEffect(() => {
        let cancelled = false;
        void withAuth((auth) => getUserWidgetsAction(auth)).then((data) => {
            if (!cancelled) setCatalog(flattenWidgetCatalog((data ?? {}) as Record<string, WidgetDefinition[]>));
        }).catch((error) => console.error("Failed to load widget catalog", error));
        return () => { cancelled = true; };
    }, [withAuth]);
    useEffect(() => {
        if (searchParams.get("edit") === "1") setEditing(true);
    }, [searchParams]);
    useEffect(() => {
        const request = searchParams.get("editWidget");
        if (!request) { handledWidgetRequest.current = null; return; }
        const requestKey = `${pageName ?? "home"}:${request}`;
        if (handledWidgetRequest.current === requestKey) return;
        const [column, key, index] = request.split(":");
        const candidates = editableColumns[column as Column] ?? Object.values(editableColumns).flat();
        const widget = candidates.find((item, i) => (item.id === request || item.configKey === key || item.type === key) && (index === undefined || i === Number(index))) ?? candidates.find((item) => item.id === request || item.configKey === request || item.type === request);
        if (widget) { handledWidgetRequest.current = requestKey; setEditingWidgetId(widget.id); }
    }, [searchParams, editableColumns, pageName]);
    useEffect(() => {
        if (!editing || addOpen || layoutOpen || editingWidgetId) return;
        const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setEditing(false); };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [editing, addOpen, layoutOpen, editingWidgetId]);
    const persist = (nextTemplate: TemplateId, nextColumns: Record<Column, ColumnWidget[]>) => {
        setTemplate(nextTemplate);
        setEditableColumns(nextColumns);
        const clock = readClockGlanceables(nextColumns, []);
        const style = nextColumns.middle.find((widget) => widget.type === "main-clock")?.properties?.["clock-style"] ?? {};
        const patch = buildPageConfigPatch(nextTemplate, nextColumns, clock.selected, clock.map, clock.intervals, style);
        // The API replaces the full configuration; retain unrelated page settings and
        // the clock's existing glanceables unless they were edited in the modal.
        for (const column of COLUMN_ORDER) {
            for (const widget of nextColumns[column]) {
                const key = widget.configKey ?? widget.type;
                if (widget.type === "main-clock" && patch.columns[column]?.[key]) {
                    if (widget.properties.glanceables === undefined) delete patch.columns[column][key].glanceables;
                    else patch.columns[column][key].glanceables = widget.properties.glanceables;
                    if (widget.properties["clock-style"] === undefined) delete patch.columns[column][key]["clock-style"];
                    else patch.columns[column][key]["clock-style"] = widget.properties["clock-style"];
                }
            }
        }
        saveQueue.current = saveQueue.current.catch(() => undefined).then(() => withAuth((auth) => updatePageConfigAction(auth, pageName, { ...config, ...patch }))).then(() => setSaveError(false)).catch((error) => { setSaveError(true); console.error("Failed to save page", error); });
    };
    const editingWidget = Object.values(editableColumns).flat().find((widget) => widget.id === editingWidgetId) ?? null;
    const widgetDefinition = (widget: ColumnWidget) => catalog.find((item) => item.key === widget.type && (item.integrationId ? `${item.integrationId}#${item.key}` === widget.configKey : true));
    const modalWidget = useMemo(() => {
        if (!editingWidget) return null;
        const definition = catalog.find((item) => item.key === editingWidget.type && (item.integrationId ? `${item.integrationId}#${item.key}` === editingWidget.configKey : true));
        const schema = definition?.sdkConfigSchema?.properties ?? definition?.input ?? {};
        const keys = Object.keys(schema as Record<string, unknown>);
        if (editingWidget.type === "shortcuts") keys.push("shortcutIds");
        const input = Object.fromEntries(keys.filter((key) => key in editingWidget.properties).map((key) => [key, editingWidget.properties[key]]));
        return { ...editingWidget, input: { ...input, ...editingWidget.input } };
    }, [editingWidget, catalog]);
    const handleDragEnd = ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) return;
        const overId = String(over.id);
        const target = overId.startsWith("column:") ? overId.slice(7) as Column : COLUMN_ORDER.find((column) => editableColumns[column].some((widget) => widget.id === overId));
        if (target && enabledColumns.includes(target)) persist(template, moveItem(editableColumns, String(active.id), overId, target));
    };
    const hasSearchBarWidget = useMemo(() => {
        const columns = config?.columns as
            | Record<Column, Record<string, any>>
            | undefined;

        if (!columns) return false;

        return COLUMN_ORDER.some((columnName) => {
            if (isModern && columnName !== "middle") return false;
            const entries = columns[columnName];
            return !!entries && typeof entries === "object" &&
                Object.keys(entries).some((entryKey) =>
                    entryKey === "search-bar"
                );
        });
    }, [config, isModern]);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const [activePanel, setActivePanel] = useState<number>(1);
    const [widgetMenuState, setWidgetMenuState] = useState<Record<string, WidgetMenuState>>({});
    const dashboardPrivacyMode = user?.searchPreferences?.privacyMode === true;
    const heightRefs = useRef<Record<string, HTMLElement | null>>({});
    const heightRefCallbacks = useRef<
        Record<string, (node: HTMLElement | null) => void>
    >({});
    const [heightRefVersion, setHeightRefVersion] = useState(0);
    const [measuredHeights, setMeasuredHeights] = useState<
        Record<string, number>
    >({});

    useEffect(() => {
        const syncRules = () => setFrameRules(
            readFrameDisplayRules(user?.screensaverPreferences as Record<string, any> | undefined),
        );
        syncRules();
        window.addEventListener("dashwise_local_config_updated", syncRules);
        return () => window.removeEventListener("dashwise_local_config_updated", syncRules);
    }, [user?.screensaverPreferences]);

    useEffect(() => {
        const timeoutSeconds = Number(frameRules.inactivityTimeout);
        if (!Number.isFinite(timeoutSeconds) || timeoutSeconds <= 0) return;

        let timer: ReturnType<typeof setTimeout> | null = null;
        const clearTimer = () => {
            if (timer !== null) clearTimeout(timer);
            timer = null;
        };
        const restartTimer = () => {
            clearTimer();
            if (document.visibilityState !== "visible") return;
            timer = setTimeout(() => {
                timer = null;
                navigate(frameRoute(frameRules.inactivityPageId));
            }, timeoutSeconds * 1000);
        };
        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") restartTimer();
            else clearTimer();
        };
        const activityEvents = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"] as const;

        restartTimer();
        for (const eventName of activityEvents) {
            window.addEventListener(eventName, restartTimer, { passive: true });
        }
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => {
            clearTimer();
            for (const eventName of activityEvents) {
                window.removeEventListener(eventName, restartTimer);
            }
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [frameRules.inactivityPageId, frameRules.inactivityTimeout, navigate]);

    const columns = useMemo(() => Object.fromEntries(COLUMN_ORDER.map((column) => [column, Object.fromEntries(editableColumns[column].map((widget, index) => [widget.configKey ?? widget.type, { ...widget.properties, ...widget.input, index }]))])) as Record<Column, Record<string, any>>, [editableColumns]);

    const refreshPageIntegrationData = useCallback(async () => {
        const response = await withAuth((auth) =>
            getPageIntegrationDataAction(auth, pageName),
        ) as any;
        primePageIntegrationConsumerCache(response);
    }, [pageName, withAuth]);

    useLayoutEffect(() => {
        if (!token) return;
        const unregisterPageSession = registerPageIntegrationSession();
        const pageId = (pageName ?? "home").trim().toLowerCase() || "home";
        const unsubscribe = subscribePageWidgets(pageId, (item) => {
            updatePageIntegrationConsumerCache(item as any);
        });
        return () => {
            unsubscribe();
            unregisterPageSession();
        };
    }, [pageName, subscribePageWidgets, token]);

    // Start each dashboard page on its center panel on mobile, and re-center when crossing 768px.
    useLayoutEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const mobile = window.matchMedia("(max-width: 767px)");
        const centerPanel = () => {
            const left = mobile.matches && !isModern ? (el.clientWidth || window.innerWidth) : 0;
            el.scrollTo({ left, behavior: "auto" });
            setActivePanel(1);
        };
        if (mobile.matches) {
            centerPanel();
        }
        mobile.addEventListener("change", centerPanel);
        return () => {
            mobile.removeEventListener("change", centerPanel);
        };
    }, [pageName, isModern]);

    // Track active panel on scroll
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        let raf = 0;
        const onScroll = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                const width = el.clientWidth || window.innerWidth;
                const idx = isModern ? 1 : Math.round(el.scrollLeft / width);
                setActivePanel(Math.min(2, Math.max(0, idx)));
            });
        };
        el.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
        return () => {
            el.removeEventListener("scroll", onScroll);
            cancelAnimationFrame(raf);
        };
    }, [isModern]);

    // Mobile touch snap
    useEffect(() => {
        const el = containerRef.current;
        if (!el || isModern || window.innerWidth >= 768) return;

        let rafId: number | null = null;
        let timeoutId: number | null = null;
        let startX = 0;
        let startTime = 0;
        let childScrollable: HTMLElement | null = null;
        let childCanScrollLeft = false;
        let childCanScrollRight = false;

        const findHorizontallyScrollable = (
            node: Element | null,
        ): HTMLElement | null => {
            while (node && node !== el) {
                const n = node as HTMLElement;
                const style = getComputedStyle(n);
                if (
                    n.scrollWidth > n.clientWidth + 1 &&
                    style.overflowX !== "hidden"
                ) return n;
                node = node.parentElement;
            }
            return null;
        };

        const onTouchStart = (e: TouchEvent) => {
            startX = e.touches[0].clientX;
            startTime = e.timeStamp;
            childScrollable = findHorizontallyScrollable(e.target as Element);
            if (childScrollable) {
                childCanScrollLeft = childScrollable.scrollLeft > 0;
                childCanScrollRight =
                    childScrollable.scrollLeft + childScrollable.clientWidth <
                        childScrollable.scrollWidth - 1;
            } else {
                childCanScrollLeft = childCanScrollRight = false;
            }
            if (rafId) cancelAnimationFrame(rafId);
            if (timeoutId) {
                clearTimeout(timeoutId);
                timeoutId = null;
            }
        };

        const onTouchEnd = (e: TouchEvent) => {
            const endX = e.changedTouches[0].clientX;
            const dx = startX - endX;
            const dt = Math.max(1, e.timeStamp - startTime);
            const velocity = dx / dt;

            if (childScrollable) {
                if (dx > 0 && childCanScrollRight) return;
                if (dx < 0 && childCanScrollLeft) return;
            }

            const width = el.clientWidth || window.innerWidth;
            let projected = el.scrollLeft + velocity * 250;
            const baseIdx = Math.round(el.scrollLeft / width);
            const distanceIdx = baseIdx + (dx > 0 ? 1 : -1);
            let idx = Math.round(projected / width);
            if (Math.abs(dx) < width * 0.3) idx = distanceIdx;
            idx = Math.max(
                0,
                Math.min(idx, Math.ceil(el.scrollWidth / width) - 1),
            );

            const abs = Math.abs(dx);
            const delay = abs < 20 ? 120 : abs < 80 ? 220 : 320;

            rafId = requestAnimationFrame(() => {
                timeoutId = window.setTimeout(() => {
                    el.scrollTo({ left: idx * width, behavior: "smooth" });
                    timeoutId = null;
                }, delay);
            });
        };

        const onTouchCancel = () => {
            const width = el.clientWidth || window.innerWidth;
            const idx = Math.round(el.scrollLeft / width);
            el.scrollTo({ left: idx * width, behavior: "smooth" });
            setActivePanel(Math.min(2, Math.max(0, idx)));
        };

        el.addEventListener("touchstart", onTouchStart, { passive: true });
        el.addEventListener("touchend", onTouchEnd, { passive: true });
        el.addEventListener("touchcancel", onTouchCancel, { passive: true });

        return () => {
            el.removeEventListener("touchstart", onTouchStart);
            el.removeEventListener("touchend", onTouchEnd);
            el.removeEventListener("touchcancel", onTouchCancel);
            if (rafId) cancelAnimationFrame(rafId);
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, [isModern]);

    // Height ref callbacks for $ref system
    const getHeightRefCallback = useCallback((key: string) => {
        if (!heightRefCallbacks.current[key]) {
            heightRefCallbacks.current[key] = (node: HTMLElement | null) => {
                if (heightRefs.current[key] === node) return;
                heightRefs.current[key] = node;
                setHeightRefVersion((v) => v + 1);
            };
        }
        return heightRefCallbacks.current[key];
    }, []);

    // Collect all $ref keys used in height values
    const referencedHeightKeys = useMemo(() => {
        if (!columns) return [];
        const keys = new Set<string>();
        for (const col of Object.values(columns)) {
            if (!col || typeof col !== "object") continue;
            for (const entryConfig of Object.values(col)) {
                const h = (entryConfig as any)?.height;
                if (typeof h === "string" && h.startsWith("$")) {
                    keys.add(h.slice(1));
                }
            }
        }
        return Array.from(keys);
    }, [columns]);

    const referencedHeightKeyString = referencedHeightKeys.join("|");

    useEffect(() => {
        if (referencedHeightKeys.length === 0) {
            setMeasuredHeights((
                prev,
            ) => (Object.keys(prev).length === 0 ? prev : {}));
            return;
        }
        if (typeof ResizeObserver === "undefined") return;

        const observers = new Map<string, ResizeObserver>();
        referencedHeightKeys.forEach((key) => {
            const node = heightRefs.current[key];
            if (!node) return;
            const measure = () => {
                const nextHeight = Math.round(
                    node.getBoundingClientRect().height,
                );
                setMeasuredHeights((prev) => {
                    if (prev[key] === nextHeight) return prev;
                    return { ...prev, [key]: nextHeight };
                });
            };
            measure();
            const observer = new ResizeObserver(measure);
            observer.observe(node);
            observers.set(key, observer);
        });

        return () => observers.forEach((o) => o.disconnect());
    }, [referencedHeightKeyString, heightRefVersion]);

    const layoutStyleVars = useMemo<CSSProperties | undefined>(() => {
        if (Object.keys(measuredHeights).length === 0) return undefined;
        const cssVars = {} as CSSProperties;
        for (const [key, value] of Object.entries(measuredHeights)) {
            (cssVars as Record<string, string>)[`--layout-${key}`] =
                `${value}px`;
        }
        return cssVars;
    }, [measuredHeights]);

    const getWidgetMenuState = (baseKey: string): WidgetMenuState =>
        widgetMenuState[baseKey] ?? {
            refreshVersion: 0,
            size: "auto",
            blurred: false,
            menuOpen: false,
        };

    const updateWidgetMenuState = (
        baseKey: string,
        updater: (current: WidgetMenuState) => WidgetMenuState,
    ) => {
        setWidgetMenuState((current) => {
            const previous = current[baseKey] ?? {
                refreshVersion: 0,
                size: "auto" as WidgetSize,
                blurred: false,
                menuOpen: false,
            };
            return { ...current, [baseKey]: updater(previous) };
        });
    };

    const refreshWidget = (baseKey: string) => {
        void refreshPageIntegrationData()
            .catch((error) => {
                console.error("Failed to refresh widget data", error);
            })
            .finally(() => {
                updateWidgetMenuState(baseKey, (current) => ({
                    ...current,
                    refreshVersion: current.refreshVersion + 1,
                }));
            });
    };

    const resizeWidget = (baseKey: string) => {
        updateWidgetMenuState(baseKey, (current) => ({
            ...current,
            resizing: !current.resizing,
        }));
    };

    const toggleWidgetBlur = (baseKey: string) => {
        updateWidgetMenuState(baseKey, (current) => ({
            ...current,
            blurred: !current.blurred,
        }));
    };

    const editWidgetProperties = (columnName: Column, entryKey: string, entryIndex: number) => {
        const widget = editableColumns[columnName][entryIndex] ?? editableColumns[columnName].find((item) => item.configKey === entryKey || item.type === entryKey);
        if (widget) setEditingWidgetId(widget.id);
    };

    const selectPanel = useCallback((panel: number) => {
        const element = containerRef.current;
        if (!element) return;

        const width = element.clientWidth || window.innerWidth;
        const lastPanel = Math.max(0, Math.ceil(element.scrollWidth / width) - 1);
        const nextPanel = Math.min(lastPanel, Math.max(0, panel));
        element.scrollTo({ left: nextPanel * width, behavior: "smooth" });
        setActivePanel(nextPanel);
    }, []);

    const renderWidgetMenuWrapper = ({
        baseKey,
        wrapperClass,
        children,
        ref,
        style,
        maxHeight,
        showMenu = true,
        onEditProperties,
        darkenOnMenu = false,
        privacyTargetSelector,
    }: {
        baseKey: string;
        wrapperClass: string;
        children: ReactNode;
        ref?: (node: HTMLElement | null) => void;
        style?: CSSProperties;
        maxHeight?: string;
        showMenu?: boolean;
        onEditProperties?: () => void;
        darkenOnMenu?: boolean;
        privacyTargetSelector?: string | false;
    }) => {
        const state = getWidgetMenuState(baseKey);
        const sizeClass = WIDGET_SIZE_CLASSNAME[state.size];
        const privacyBlurred = dashboardPrivacyMode && privacyTargetSelector !== false;
        const isBlurred = privacyBlurred || state.blurred;
        const privacySourceId = `dashwise-widget-content-${baseKey}`;
        return (
            <div
                key={baseKey}
                ref={ref}
                className={[
                    wrapperClass,
                    "group/widget-menu relative",
                    state.customHeight ? "" : sizeClass,
                    state.resizing ? "ring-1 ring-primary/60 rounded-xl" : "",
                ].filter(Boolean).join(" ")}
                style={{
                    ...style,
                    ...(state.customHeight
                        ? { height: `${state.customHeight}px`, overflowY: "auto" }
                        : maxHeight
                            ? { maxHeight, overflowY: "auto" }
                            : {}),
                }}
            >
                <div
                    id={privacySourceId}
                    key={state.refreshVersion}
                    className={state.size === "auto" && !state.customHeight ? undefined : "h-full"}
                    style={{ visibility: isBlurred ? "hidden" : undefined }}
                >
                    {children}
                </div>
                {state.resizing && (
                    <>
                        <div className="absolute right-11 top-2 z-30 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                            {state.customHeight ? (
                                <span className="font-mono text-white/75">{state.customHeight}px</span>
                            ) : (
                                <span className="text-white/75">Drag corner</span>
                            )}
                            {state.customHeight && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateWidgetMenuState(baseKey, (c) => ({
                                            ...c,
                                            customHeight: undefined,
                                        }))
                                    }
                                    className="text-white/60 hover:text-white"
                                >
                                    Reset
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() =>
                                    updateWidgetMenuState(baseKey, (c) => ({
                                        ...c,
                                        resizing: false,
                                    }))
                                }
                                className="text-primary hover:underline"
                            >
                                Done
                            </button>
                        </div>
                        <button
                            type="button"
                            aria-label="Drag to resize widget"
                            title="Drag to resize widget"
                            onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                const container = e.currentTarget.parentElement;
                                const startY = e.clientY;
                                const startHeight =
                                    state.customHeight ??
                                    container?.getBoundingClientRect().height ??
                                    240;
                                const onMove = (moveEvent: PointerEvent) => {
                                    const nextHeight = Math.round(
                                        Math.min(720, Math.max(120, startHeight + (moveEvent.clientY - startY))),
                                    );
                                    updateWidgetMenuState(baseKey, (c) => ({
                                        ...c,
                                        customHeight: nextHeight,
                                    }));
                                };
                                const onUp = () => {
                                    window.removeEventListener("pointermove", onMove);
                                    window.removeEventListener("pointerup", onUp);
                                };
                                window.addEventListener("pointermove", onMove);
                                window.addEventListener("pointerup", onUp);
                            }}
                            className="absolute bottom-1.5 right-1.5 z-30 flex h-6 w-6 cursor-nwse-resize items-center justify-center rounded-md border border-white/20 bg-black/60 text-white shadow-md backdrop-blur-md transition-colors hover:bg-black/80"
                        >
                            <MaterialSymbolsIcon name="south_east" size={14} />
                        </button>
                    </>
                )}
                {darkenOnMenu && state.menuOpen && (
                    <div className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-black/50" />
                )}
                {showMenu && !editing && (
                    <div className="absolute right-2 top-2 z-30 opacity-0 transition-opacity group-hover/widget-menu:opacity-100 focus-within:opacity-100">
                        <DropdownMenu
                            open={state.menuOpen}
                            onOpenChange={(open) => updateWidgetMenuState(baseKey, (current) => ({ ...current, menuOpen: open }))}
                        >
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Widget options"
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white shadow-lg backdrop-blur-md transition hover:bg-black/55 focus:outline-none focus:ring-2 focus:ring-white/40"
                                >
                                    <MaterialSymbolsIcon name="more_horiz" size={16} />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="frosted min-w-44 text-foreground">
                                <DropdownMenuItem onClick={() => refreshWidget(baseKey)}>
                                    <MaterialSymbolsIcon name="refresh" size={16} />
                                    Refresh data
                                </DropdownMenuItem>
                                {onEditProperties && (
                                    <DropdownMenuItem onClick={onEditProperties}>
                                        <MaterialSymbolsIcon name="edit" size={16} />
                                        Edit properties
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => resizeWidget(baseKey)}>
                                    <MaterialSymbolsIcon name="open_in_full" size={16} />
                                    Resize widget
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    disabled={dashboardPrivacyMode}
                                    onClick={() => toggleWidgetBlur(baseKey)}
                                >
                                    <MaterialSymbolsIcon name="visibility_off" size={16} />
                                    {dashboardPrivacyMode
                                        ? "Privacy mode enabled"
                                        : state.blurred
                                            ? "Unblur widget"
                                            : "Blur widget"}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                )}
                {isBlurred && (
                    <WidgetPrivacyOverlay
                        sourceId={privacySourceId}
                        refreshVersion={state.refreshVersion}
                        targetSelector={privacyBlurred ? privacyTargetSelector : undefined}
                    />
                )}
            </div>
        );
    };

    const renderWidgetEntry = (
        columnName: Column,
        entryKey: string,
        entryConfig: Record<string, any> | null | undefined,
        entryIndex: number,
    ) => {
        const cfg = entryConfig ?? {};
        const wrapperClass = ["mb-3", cfg.className].filter(Boolean).join(
            " ",
        );
        const baseKey = `${columnName}-${entryKey}`;
        const maxWidgetHeight = resolveWidgetDimension(
            cfg.max_widget_height ?? cfg.properties?.max_widget_height,
        );

        switch (entryKey) {
            case "placeholder": {
                const h = cfg.height;
                let heightStyle: string | undefined;
                if (typeof h === "string") {
                    heightStyle = h.startsWith("$")
                        ? `var(--layout-${h.slice(1)})`
                        : h;
                } else if (typeof h === "number") {
                    heightStyle = `${h}px`;
                }
                return (
                    renderWidgetMenuWrapper({
                        baseKey,
                        wrapperClass,
                        maxHeight: maxWidgetHeight,
                        style: heightStyle ? { height: heightStyle } : undefined,
                        children: renderWidget({
                            type: "placeholder",
                            params: cfg.params,
                            className: "h-full w-full",
                        }),
                    })
                );
            }
            case "main-clock": {
                const ref = getHeightRefCallback("main-clock");
                return (
                    renderWidgetMenuWrapper({
                        baseKey,
                        wrapperClass,
                        maxHeight: maxWidgetHeight,
                        ref,
                        showMenu: false,
                        privacyTargetSelector: ".area-gl1, .area-gl2",
                        children: renderWidget({
                            type: "main-clock",
                            params: cfg,
                            className: "w-full",
                        }),
                    })
                );
            }
            case "search-bar":
                return (
                    renderWidgetMenuWrapper({
                        baseKey,
                        wrapperClass,
                        maxHeight: maxWidgetHeight,
                        showMenu: false,
                        privacyTargetSelector: false,
                        children: renderWidget({
                            type: "search-bar",
                            defaultOpen: openFromURL ?? false,
                        }),
                    })
                );
            case "link-view":
                return (
                    renderWidgetMenuWrapper({
                        baseKey,
                        wrapperClass,
                        maxHeight: maxWidgetHeight,
                        onEditProperties: () => editWidgetProperties(columnName, entryKey, entryIndex),
                        privacyTargetSelector: false,
                        children: renderWidget({
                            type: "link-view",
                            params: cfg,
                        }),
                    })
                );
            default:
                // Fall back to integration widget-by-key renderer, then to generic widget.
                return renderWidgetMenuWrapper({
                    baseKey,
                    wrapperClass,
                    maxHeight: maxWidgetHeight,
                    showMenu: entryKey !== "glanceable-clock",
                    onEditProperties: (entryKey === "image" || hasWidgetProperties(cfg))
                        ? () => editWidgetProperties(columnName, entryKey, entryIndex)
                        : undefined,
                    darkenOnMenu: entryKey === "image",
                    privacyTargetSelector: entryKey === "glanceable-clock"
                        ? ".area-gl1, .area-gl2"
                        : undefined,
                    children: renderWidget({
                        type: entryKey,
                        consumerKey: typeof cfg.configKey === "string" && cfg.configKey.trim()
                            ? cfg.configKey.trim()
                            : undefined,
                        params: cfg,
                        className: wrapperClass,
                    }),
                });
        }
    };

    const renderColumnSkeleton = (columnName: Column) => {
        switch (columnName) {
            case "left":
                return (
                    <div className="space-y-4 w-full">
                        {/* Clock skeleton */}
                        <div className="h-[96px] w-full frosted rounded-xl animate-pulse flex items-center justify-center">
                            <div className="h-4 w-1/3 bg-white/10 rounded animate-pulse" />
                        </div>
                        {/* Widget panel skeleton */}
                        <div className="h-[250px] w-full frosted rounded-xl animate-pulse flex flex-col p-4 space-y-3">
                            <div className="h-4 w-1/4 bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-full bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-5/6 bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-4/6 bg-white/10 rounded animate-pulse" />
                        </div>
                    </div>
                );
            case "middle":
                return (
                    <div className="space-y-4 w-full">
                        {/* Search Bar skeleton */}
                        <div className="h-[42px] w-full frosted rounded-xl animate-pulse flex items-center px-4">
                            <div className="h-4 w-12 bg-white/10 rounded animate-pulse" />
                        </div>
                        {/* Link tiles grid skeleton */}
                        <div className="p-4 frosted rounded-xl w-full">
                            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-4 lg:grid-cols-6 gap-3">
                                {Array.from({ length: 12 }).map((_, i) => (
                                    <div
                                        key={i}
                                        className="aspect-square w-full frosted rounded-xl animate-pulse flex items-center justify-center"
                                    >
                                        <div className="w-1/2 h-1/2 rounded bg-white/10 animate-pulse" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            case "right":
                return (
                    <div className="space-y-4 w-full">
                        <div className="h-[180px] w-full frosted rounded-xl animate-pulse flex flex-col p-4 space-y-3">
                            <div className="h-4 w-1/3 bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-full bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-full bg-white/10 rounded animate-pulse" />
                        </div>
                        <div className="h-[180px] w-full frosted rounded-xl animate-pulse flex flex-col p-4 space-y-3">
                            <div className="h-4 w-1/4 bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-full bg-white/10 rounded animate-pulse" />
                            <div className="h-2.5 w-5/6 bg-white/10 rounded animate-pulse" />
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    const renderColumn = (columnName: Column) => {
        if (!enabledColumns.includes(columnName)) {
            return <div key={columnName} aria-hidden="true" className="hidden md:block pointer-events-none" />;
        }
        const entries = columns?.[columnName];
        const sortedEntries = entries && typeof entries === "object" ? sortWidgetEntries(entries) : [];
        return (
            <div
                key={columnName}
                id={COLUMN_PANEL_IDS[columnName]}
                className={`${COLUMN_CLASSNAME[columnName]} ${columnName !== "middle" && !isLoading && sortedEntries.length === 0 && !editing ? "md:invisible md:p-0" : ""}`}
                style={{ scrollSnapStop: "always", touchAction: "pan-x" }}
            >
                {isLoading
                    ? (
                        renderColumnSkeleton(columnName)
                    )
                    : (
                        editing ? <EditableColumn column={columnName} empty={editableColumns[columnName].length === 0}>
                            <SortableContext items={editableColumns[columnName].map((widget) => widget.id)} strategy={verticalListSortingStrategy}>
                                {editableColumns[columnName].map((widget, index) => <EditableWidget key={widget.id} widget={widget} name={widgetDefinition(widget)?.name ?? widget.type} onEdit={() => setEditingWidgetId(widget.id)} onDelete={() => persist(template, { ...editableColumns, [columnName]: editableColumns[columnName].filter((item) => item.id !== widget.id) })}>
                                    {renderWidgetEntry(columnName, widget.type, { ...widget.properties, ...widget.input, configKey: widget.configKey }, index)}
                                </EditableWidget>)}
                            </SortableContext>
                        </EditableColumn> : sortedEntries.map(([key, cfg], index) => {
                            const widget = editableColumns[columnName][index];
                            return renderWidgetEntry(columnName, widget?.type ?? key, { ...(cfg as Record<string, any>), configKey: widget?.configKey }, index);
                        })
                    )}
            </div>
        );
    };

    if (!config && !isLoading) {
        return <PageNotFound />;
    }

    return (
        <>
            <div className="grid grid-rows-[minmax(0,1fr)_36px] h-dvh pt-5 p-2 overflow-x-hidden text-(--surface-foreground) bg-(--surface)">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}><main
                    id="page-content-container"
                    ref={containerRef}
                    className="
                    flex snap-x snap-mandatory overflow-x-auto touch-pan-x overflow-y-auto scrollbar-hidden md:scrollbar-auto md:overflow-x-hidden
                    md:grid md:grid-cols-[var(--dashboard-columns)] min-h-0 overscroll-none
                "
                    style={{ ...layoutStyleVars, "--dashboard-columns": isModern ? "15% minmax(0, 1fr) 15%" : `${isLoading || (editing && enabledColumns.includes("left")) || Object.keys(columns?.left ?? {}).length ? "25%" : "0px"} minmax(0, 1fr) ${isLoading || (editing && enabledColumns.includes("right")) || Object.keys(columns?.right ?? {}).length ? "25%" : "0px"}` } as CSSProperties}
                >
                    {COLUMN_ORDER.map(renderColumn)}
                </main></DndContext>

                <BottomNavbar
                    editing={editing} pageName={pageName} onAdd={() => setAddOpen(true)} onEdit={() => setEditing(true)} onDone={() => setEditing(false)} onEditLayout={() => setLayoutOpen(true)}
                    activePanel={activePanel}
                    columns={isModern ? undefined : columns}
                    onSelectPanel={selectPanel}
                    showSmartFrameButton={frameRules.showButton === true}
                    manualFramePath={frameRoute(frameRules.manualPageId)}
                />
            </div>
            {saveError && <div role="alert" className="frosted fixed bottom-16 right-4 z-50 rounded-lg p-3 text-sm">Could not save page changes. Try another edit to retry.</div>}
            <AddToPageModal open={addOpen} onOpenChange={setAddOpen} enabledColumns={enabledColumns} onAddWidget={(item, column) => {
                const widget: ColumnWidget = { id: createWidgetId(), type: item.key, configKey: item.integrationId ? `${item.integrationId}#${item.key}` : item.key, properties: {} };
                if (Object.values(editableColumns).flat().some((existing) => (existing.configKey ?? existing.type) === widget.configKey)) return;
                persist(template, { ...editableColumns, [column]: [...editableColumns[column], widget] });
            }} onLinkSaved={() => { void refreshPageIntegrationData(); }} />
            <EditPageLayoutModal open={layoutOpen} onOpenChange={setLayoutOpen} template={template} onSelectTemplate={(next) => {
                const enabled = enabledColumnsFromTemplate(next);
                const nextColumns = { left: [...editableColumns.left], middle: [...editableColumns.middle], right: [...editableColumns.right] };
                for (const column of COLUMN_ORDER) if (!enabled.includes(column)) { nextColumns.middle.push(...nextColumns[column]); nextColumns[column] = []; }
                persist(next, nextColumns);
            }} />
            <EditWidgetModal open={!!editingWidget} onOpenChange={(open) => { if (!open) setEditingWidgetId(null); }} widget={modalWidget} widgetDefinition={editingWidget ? widgetDefinition(editingWidget) : undefined} onSave={(updated) => persist(template, Object.fromEntries(COLUMN_ORDER.map((column) => [column, editableColumns[column].map((widget) => widget.id === updated.id ? updated : widget)])) as Record<Column, ColumnWidget[]>)} />
            {!isLoading && openFromURL && !hasSearchBarWidget && (
                <div className="hidden">
                    {renderWidget({
                        type: "search-bar",
                        defaultOpen: true,
                    })}
                </div>
            )}
        </>
    );
}

interface BottomNavbarProps {
    editing: boolean; pageName?: string; onAdd: () => void; onEdit: () => void; onDone: () => void; onEditLayout: () => void;
    activePanel?: number;
    showPages?: boolean;
    columns?: Record<string, any>;
    onSelectPanel?: (panel: number) => void;
    showSmartFrameButton?: boolean;
    manualFramePath?: string;
}

function BottomNavbar({
    editing, pageName, onAdd, onEdit, onDone, onEditLayout,
    activePanel = 1,
    showPages = true,
    columns,
    onSelectPanel,
    showSmartFrameButton = false,
    manualFramePath = "/frame",
}: BottomNavbarProps) {
    const { unreadCount } = useActivity();
    const [isFullscreen, setIsFullscreen] = useState(() => {
        return typeof document !== "undefined" && !!document.fullscreenElement;
    });

    useEffect(() => {
        const onFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };

        document.addEventListener("fullscreenchange", onFullscreenChange);
        onFullscreenChange();

        return () => {
            document.removeEventListener(
                "fullscreenchange",
                onFullscreenChange,
            );
        };
    }, []);

    const toggleFullscreen = useCallback(async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
                return;
            }

            await document.documentElement.requestFullscreen();
        } catch (error) {
            console.error(error);
        }
    }, []);

    const hasLeftColumn = columns?.left && Object.keys(columns.left).length > 0;
    const hasRightColumn = columns?.right &&
        Object.keys(columns.right).length > 0;
    const showThreeDots = !!(hasLeftColumn && hasRightColumn);

    const gearStyle = `
        .gear-rotate { display: inline-block; }
        .gear-link:hover .gear-rotate { animation: dashwise-rotate-180 600ms ease-in-out forwards; }
        @keyframes dashwise-rotate-180 { from { transform: rotate(0deg); } to { transform: rotate(180deg); } }
    `;

    if (editing) return <div id="page-footer" className="frosted animate-in fade-in slide-in-from-bottom-2 duration-200 mb-2 flex h-10 min-w-0 items-center justify-between gap-2 rounded-full px-4">
        <span className="truncate text-sm font-medium">Editing {pageName ?? "home"}</span>
        <div className="flex shrink-0 items-center gap-3 text-sm"><button type="button" aria-label="Add to page" onClick={onAdd} className="flex items-center hover:text-primary transition-colors"><MaterialSymbolsIcon name="add" size={20} /></button><button type="button" className="flex items-center gap-1 hover:text-primary transition-colors" onClick={onEditLayout}><MaterialSymbolsIcon name="grid_view" size={18} />Edit layout</button><button type="button" className="font-medium hover:text-primary transition-colors" onClick={onDone}>Done</button></div>
    </div>;
    return (
        <>
            <style>{gearStyle}</style>
            <div
                className="animate-in fade-in duration-200 grid grid-cols-[1fr_minmax(0,300px)_1fr] gap-2 items-center md:px-0 mb-2"
                id="page-footer"
            >
            <div id="app-details" className="flex min-w-0 items-center justify-self-start gap-0 frosted rounded-full px-3 py-1 w-fit">
                <QuickLaunchPopover />
                {showPages && <PagesTabs />}
            </div>

            <div className="flex justify-center min-w-0">
                <div className="w-[min(300px,100%)]"><SearchBar useRedirect={false} /></div>
                <div className="md:hidden fixed left-0 right-0 bottom-6 flex justify-center z-50 pointer-events-none">
                    <div className="pointer-events-auto bg-transparent px-2 py-1 rounded-full">
                        <DotIndicator
                            showThreeDots={showThreeDots}
                            active={activePanel}
                            onSelectPanel={onSelectPanel}
                        />
                    </div>
                </div>
            </div>

            <ul className="grid grid-flow-col auto-cols-max items-center justify-end gap-2">
                <li><button type="button" aria-label="Add to page" onClick={onAdd} className="frosted p-2.5 rounded-full group transition-colors duration-200 aspect-square flex items-center justify-center"><MaterialSymbolsIcon name="add" size={20} className="text-foreground group-hover:text-primary transition-colors duration-200" /></button></li>
                <li><button type="button" aria-label="Edit page" title="Edit page" onClick={onEdit} className="frosted p-2.5 rounded-full group transition-colors duration-200 aspect-square flex items-center justify-center"><MaterialSymbolsIcon name="edit" size={20} className="text-foreground group-hover:text-primary transition-colors duration-200" /></button></li>
                {showSmartFrameButton && (
                    <li>
                        <Link
                            to={manualFramePath}
                            className="hidden md:flex frosted p-2.5 rounded-full group transition-colors duration-200 aspect-square items-center justify-center"
                            title="Open Smart Frame"
                        >
                            <MaterialSymbolsIcon
                                name="desktop_windows" size={20}
                                className="text-foreground group-hover:text-primary transition-colors duration-200"
                            />
                        </Link>
                    </li>
                )}
                <li>
                    <Link
                        to="/settings/appearance"
                        aria-label="Settings"
                        className="frosted p-2.5 rounded-full gear-link transition-colors duration-200 aspect-square flex items-center justify-center"
                    >
                        <MaterialSymbolsIcon
                            name="settings" size={20}
                            className="gear-rotate text-foreground group-hover:text-primary transition-colors duration-200"
                        />
                    </Link>
                </li>
            </ul>
        </div>
        </>
    );
}

function DotIndicator(
    {
        showThreeDots,
        active,
        onSelectPanel,
    }: {
        showThreeDots: boolean;
        active: number;
        onSelectPanel?: (panel: number) => void;
    },
) {
    const dotBase =
        "inline-block w-2.5 h-2.5 rounded-full transition-transform transition-opacity";
    const activeClasses = "scale-110 opacity-100";
    const inactiveClasses = "scale-100 opacity-60";
    const buttonBase =
        "flex h-8 w-8 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60";

    if (!showThreeDots) {
        return (
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    aria-label="Show main panel"
                    aria-current={active === 1 ? "true" : undefined}
                    className={buttonBase}
                    onClick={() => onSelectPanel?.(1)}
                >
                    <span
                        className={`${dotBase} ${
                            active === 1 ? activeClasses : inactiveClasses
                        } bg-white`}
                        aria-hidden
                    />
                </button>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => (
                <button
                    key={i}
                    type="button"
                    aria-label={`Show ${i === 0 ? "left" : i === 1 ? "main" : "right"} panel`}
                    aria-current={active === i ? "true" : undefined}
                    className={buttonBase}
                    onClick={() => onSelectPanel?.(i)}
                >
                    <span
                        className={`${dotBase} ${
                            active === i ? activeClasses : inactiveClasses
                        } bg-white`}
                        aria-hidden
                    />
                </button>
            ))}
        </div>
    );
}
