import type { ComponentType } from "react";

export interface MetadesignComponentEntry {
  slug: string;
  title: string;
  description: string;
  group?: string;
  sourcePath: string;
  load: () => Promise<{ default: ComponentType }>;
}

export interface MetadesignProposalEntry {
  slug: string;
  title: string;
  description: string;
  status: "draft" | "review" | "approved";
  load: () => Promise<{ default: ComponentType }>;
}

export const metadesignComponents: MetadesignComponentEntry[] = [
  // navigation
  {
    slug: "sliding-pill-tabs",
    title: "SlidingPillTabs",
    description: "Compact pill tab selector with an animated frosted indicator.",
    group: "navigation",
    sourcePath: "packages/ui/src/components/sliding-pill-tabs.tsx",
    load: () => import("./showcases/SlidingPillTabsShowcase"),
  },
  {
    slug: "tab-switcher",
    title: "TabSwitcher",
    description: "Reusable frosted pill tab switcher used in Settings > Search.",
    group: "navigation",
    sourcePath: "apps/web/src/components/common/TabSwitcher.tsx",
    load: () => import("./showcases/TabSwitcherShowcase"),
  },
  {
    slug: "quick-launch-popover",
    title: "QuickLaunchPopover",
    description: "Footer quick launch menu for switching apps and system destinations.",
    group: "navigation",
    sourcePath: "packages/ui/src/dashboard/LaunchPopovers.tsx",
    load: () => import("./showcases/QuickLaunchPopoverShowcase"),
  },
  {
    slug: "page-switcher-popover",
    title: "PageSwitcherPopover",
    description: "Popover for switching, creating, renaming, and deleting dashboard pages.",
    group: "navigation",
    sourcePath: "packages/ui/src/dashboard/LaunchPopovers.tsx",
    load: () => import("./showcases/PageSwitcherPopoverShowcase"),
  },
  {
    slug: "spotlight-search",
    title: "SearchTrigger & SpotlightSearchDialog",
    description: "⌘K search pill trigger and animated frosted spotlight dialog shell.",
    group: "navigation",
    sourcePath: "packages/ui/src/dashboard/Search.tsx",
    load: () => import("./showcases/SearchShowcase"),
  },

  // dashboard & widgets
  {
    slug: "clock-display",
    title: "ClockDisplay & ActivityClock",
    description: "Per-character clock display with outline mode and activity summary bar.",
    group: "widgets",
    sourcePath: "packages/ui/src/dashboard/ClockDisplay.tsx",
    load: () => import("./showcases/ClockDisplayShowcase"),
  },
  {
    slug: "progress-widget",
    title: "ProgressWidget",
    description: "Frosted time-progress widget for day, week, month, and year periods.",
    group: "widgets",
    sourcePath: "apps/web/src/components/widgets/ProgressWidget.tsx",
    load: () => import("./showcases/ProgressWidgetShowcase"),
  },
  {
    slug: "paginated-carousel-view",
    title: "PaginatedCarouselView",
    description: "Responsive horizontally paginated grid used by links and font pickers.",
    group: "widgets",
    sourcePath: "apps/web/src/components/widgets/PaginatedCarouselView.tsx",
    load: () => import("./showcases/PaginatedCarouselViewShowcase"),
  },
  {
    slug: "link-view",
    title: "LinkView",
    description: "Dashboard and Links Home link grid/group renderer.",
    group: "widgets",
    sourcePath: "apps/web/src/components/widgets/LinkView.tsx",
    load: () => import("./showcases/LinkViewShowcase"),
  },
  {
    slug: "link-tile",
    title: "LinkTile",
    description: "Individual link tile with icon, status dot, edit action, and density variants.",
    group: "widgets",
    sourcePath: "apps/web/src/components/widgets/LinkView.tsx",
    load: () => import("./showcases/LinkTileShowcase"),
  },
  {
    slug: "shortcuts-widget",
    title: "ShortcutsWidget",
    description: "Quick action and shortcut tile widget rendered on dashboards.",
    group: "widgets",
    sourcePath: "apps/web/src/components/widgets/ShortcutsWidget.tsx",
    load: () => import("./showcases/ShortcutsWidgetShowcase"),
  },

  // monitoring & views
  {
    slug: "monitoring-timeline",
    title: "MonitoringTimeline",
    description: "Proportional up/down state timeline for monitors and incident dialogs.",
    group: "monitoring & views",
    sourcePath: "apps/web/src/components/monitoring/MonitoringTimeline.tsx",
    load: () => import("./showcases/MonitoringTimelineShowcase"),
  },
  {
    slug: "activity-stream",
    title: "ActivityStream",
    description: "Severity-coded activity rows in full and compact densities.",
    group: "monitoring & views",
    sourcePath: "apps/web/src/components/activity/ActivityStream.tsx",
    load: () => import("./showcases/ActivityStreamShowcase"),
  },
  {
    slug: "resource-list",
    title: "ResourceList",
    description: "Multi-renderer resource list supporting card grid, table, and article-list views.",
    group: "monitoring & views",
    sourcePath: "apps/web/src/components/views/ResourceList.tsx",
    load: () => import("./showcases/ResourceListShowcase"),
  },

  // settings
  {
    slug: "universal-icon-picker",
    title: "UniversalIconPicker",
    description: "Popover and modal icon picker across Material Symbols, selfh.st, emojis, and URLs.",
    group: "settings",
    sourcePath: "apps/web/src/components/settings/UniversalIconPicker.tsx",
    load: () => import("./showcases/UniversalIconPickerShowcase"),
  },
  {
    slug: "clock-font-carousel",
    title: "ClockFontSelectionCarousel",
    description: "Font and style selector for dashboard clocks.",
    group: "settings",
    sourcePath: "apps/web/src/components/settings/ClockFontSelectionCarousel.tsx",
    load: () => import("./showcases/ClockFontSelectionCarouselShowcase"),
  },
  {
    slug: "wallpaper-filters",
    title: "Wallpaper Filter Sliders",
    description: "Blur and brightness sliders for tuning wallpaper backdrop filters.",
    group: "settings",
    sourcePath: "apps/web/src/components/settings/WallpaperBlurSlider.tsx",
    load: () => import("./showcases/WallpaperFiltersShowcase"),
  },
  {
    slug: "theme-select",
    title: "ThemeSelect",
    description: "Accent color, theme mode, and link tile style selector.",
    group: "settings",
    sourcePath: "apps/web/src/components/settings/ThemeSelect.tsx",
    load: () => import("./showcases/ThemeSelectShowcase"),
  },
];

export const metadesignProposals: MetadesignProposalEntry[] = [
  {
    slug: "better-link-tiles",
    title: "Better Link Tiles",
    description: "Smart orphan-free label wrapping, ellipsis width optimization, and top-right notification-style status badges.",
    status: "draft",
    load: () => import("./proposals/better-link-tiles/page"),
  },
  {
    slug: "edit-link-modal",
    title: "Edit Link Modal",
    description: "Always-open exploration of compact header, tabbed, and split-inspector layouts for editing links.",
    status: "draft",
    load: () => import("./proposals/edit-link-modal/page"),
  },
];

export function getMetadesignComponent(slug: string): MetadesignComponentEntry | undefined {
  return metadesignComponents.find((entry) => entry.slug === slug);
}

export function getMetadesignProposal(slug: string): MetadesignProposalEntry | undefined {
  return metadesignProposals.find((entry) => entry.slug === slug);
}
