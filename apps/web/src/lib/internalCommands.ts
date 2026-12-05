export type InternalCommand = {
  id: string;
  name: string;
  icon: string;
  secondaryInfo: string;
  action: string;
  actions?: Record<string, string>;
  tags: string[];
};

/**
 * Static Dashwise-internal navigation routes and client actions.
 * Kept purely in the lazy-loaded CommandBar chunk rather than generated or
 * indexed as database shortcut records.
 */
export const DASHWISE_INTERNAL_COMMANDS: readonly InternalCommand[] = [
  {
    id: "internal:settings",
    name: "Settings",
    icon: "fa6-solid:gear",
    secondaryInfo: "Dashwise",
    action: "url:/settings/appearance",
    actions: { "Go to URL": "link:/settings/appearance" },
    tags: ["Settings", "Preferences"],
  },
  {
    id: "internal:settings-appearance",
    name: "Appearance Settings",
    icon: "fa6-solid:palette",
    secondaryInfo: "Dashwise",
    action: "url:/settings/appearance",
    tags: ["Settings", "Preferences", "Appearance"],
  },
  {
    id: "internal:settings-pages",
    name: "Pages Settings",
    icon: "fa6-solid:layer-group",
    secondaryInfo: "Dashwise",
    action: "url:/settings/pages",
    tags: ["Settings", "Pages", "Layout"],
  },
  {
    id: "internal:settings-integrations",
    name: "Integrations Settings",
    icon: "fa6-solid:plug",
    secondaryInfo: "Dashwise",
    action: "url:/settings/integrations",
    tags: ["Settings", "Integrations", "Connections"],
  },
  {
    id: "internal:settings-search",
    name: "Search Preferences",
    icon: "fa6-solid:magnifying-glass",
    secondaryInfo: "Dashwise",
    action: "url:/settings/search",
    tags: ["Settings", "Search", "Preferences"],
  },
  {
    id: "internal:notifications",
    name: "Notifications Inbox",
    icon: "fa6-solid:bell",
    secondaryInfo: "Dashwise",
    action: "url:/apps/monitoring/notifications",
    tags: ["Notifications", "Inbox", "Alerts"],
  },
  {
    id: "internal:links",
    name: "Links",
    icon: "fa6-solid:link",
    secondaryInfo: "Dashwise",
    action: "url:/apps/links/home",
    tags: ["Links", "Bookmarks", "Home"],
  },
  {
    id: "internal:add-home-link",
    name: "Add Home Link",
    icon: "fa6-solid:plus",
    secondaryInfo: "Dashwise",
    action: "url:/home?addLink=1",
    tags: ["Links", "Bookmarks", "Home", "Add"],
  },
  {
    id: "internal:monitoring",
    name: "Monitoring",
    icon: "fa6-solid:chart-line",
    secondaryInfo: "Dashwise",
    action: "url:/apps/monitoring",
    tags: ["Monitoring", "Health", "Status"],
  },
  {
    id: "internal:home",
    name: "Home",
    icon: "fa6-solid:house",
    secondaryInfo: "Dashwise",
    action: "url:/home",
    tags: ["Dashboard", "Home", "Overview"],
  },
  {
    id: "internal:news",
    name: "News",
    icon: "fa6-solid:newspaper",
    secondaryInfo: "Dashwise",
    action: "url:/apps/news",
    tags: ["News", "Feeds", "Updates"],
  },
  {
    id: "internal:frame",
    name: "Smart Frame",
    icon: "teenyicons:screen-solid",
    secondaryInfo: "Dashwise",
    action: "url:/frame",
    tags: ["QuickLaunch", "Frame"],
  },
  {
    id: "internal:settings-frame",
    name: "Frame Settings",
    icon: "fa6-solid:display",
    secondaryInfo: "Dashwise",
    action: "url:/settings/screensaver",
    tags: ["Settings", "Preferences", "Frame", "Screensaver"],
  },
  {
    id: "internal:logout",
    name: "Log out",
    icon: "fa6-solid:right-from-bracket",
    secondaryInfo: "Dashwise",
    action: "logout:",
    tags: ["Log out", "Logout", "Sign out", "Signout"],
  },
  {
    id: "internal:privacy",
    name: "Toggle privacy mode",
    icon: "fa6-solid:eye-slash",
    secondaryInfo: "Dashwise",
    action: "privacy:",
    tags: ["Privacy", "Privacy mode", "Toggle privacy", "Dashboard privacy"],
  },
  {
    id: "internal:theme",
    name: "Toggle theme",
    icon: "fa6-solid:circle-half-stroke",
    secondaryInfo: "Dashwise",
    action: "theme:",
    tags: ["Theme", "Light", "Dark", "Appearance"],
  },
  {
    id: "internal:link-tile-layout",
    name: "Toggle link tile layout",
    icon: "fa6-solid:grip-lines",
    secondaryInfo: "Dashwise",
    action: "link-tile-layout:",
    tags: ["Links", "Link tiles", "Layout", "Compact", "Default"],
  },
];
