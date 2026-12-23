import { useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ShortcutsWidget from "@/components/widgets/ShortcutsWidget";
import { queryKeys } from "@/lib/queryClient";
import type { ViewResourcePage, ViewResourceQuery } from "@/lib/viewsApi";
import { ShowcaseFrame, ShowcaseSegmentedControl } from "../components/ShowcaseFrame";

const SHORTCUTS_QUERY: ViewResourceQuery = {
  types: ["dashwise.shortcut"],
  provider: "dashwise",
  providerInstanceId: "shortcuts",
  capabilities: [],
  filters: [{ field: "kind", operator: "eq", value: "shortcut" }],
  search: "",
  orderBy: "updatedAt",
  limit: 200,
  offset: 0,
};

const SAMPLE_SHORTCUT_IDS = [
  "shortcut-theme",
  "shortcut-layout",
  "shortcut-proxmox",
  "shortcut-grafana",
];

const SAMPLE_SHORTCUTS_PAGE: ViewResourcePage = {
  total: 4,
  limit: 200,
  offset: 0,
  items: [
    {
      id: "res-sc-1",
      type: "dashwise.shortcut",
      provider: "dashwise",
      providerInstanceId: "shortcuts",
      providerResourceId: "shortcut-theme",
      capabilities: ["action"],
      state: "ready",
      data: {
        name: "Toggle Theme",
        icon: "contrast",
        action: "theme:toggle",
      },
      createdAt: "2026-11-01T10:00:00Z",
      updatedAt: "2026-12-22T20:00:00Z",
    },
    {
      id: "res-sc-2",
      type: "dashwise.shortcut",
      provider: "dashwise",
      providerInstanceId: "shortcuts",
      providerResourceId: "shortcut-layout",
      capabilities: ["action"],
      state: "ready",
      data: {
        name: "Tile Density",
        icon: "grid_view",
        action: "link-tile-layout:toggle",
      },
      createdAt: "2026-11-01T10:00:00Z",
      updatedAt: "2026-12-22T20:00:00Z",
    },
    {
      id: "res-sc-3",
      type: "dashwise.shortcut",
      provider: "dashwise",
      providerInstanceId: "shortcuts",
      providerResourceId: "shortcut-proxmox",
      capabilities: ["action"],
      state: "ready",
      data: {
        name: "Proxmox VE",
        icon: "dns",
        action: "https://pve.local:8006",
      },
      createdAt: "2026-11-01T10:00:00Z",
      updatedAt: "2026-12-22T20:00:00Z",
    },
    {
      id: "res-sc-4",
      type: "dashwise.shortcut",
      provider: "dashwise",
      providerInstanceId: "shortcuts",
      providerResourceId: "shortcut-grafana",
      capabilities: ["action"],
      state: "ready",
      data: {
        name: "Grafana",
        icon: "monitoring",
        action: "https://grafana.local",
      },
      createdAt: "2026-11-01T10:00:00Z",
      updatedAt: "2026-12-22T20:00:00Z",
    },
  ],
};

const DATA_STATE_TABS = [
  { value: "populated", label: "showcase data" },
  { value: "empty", label: "empty" },
];

export default function ShortcutsWidgetShowcase() {
  const [dataState, setDataState] = useState("populated");

  const populatedClient = useMemo(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          refetchOnWindowFocus: false,
          staleTime: Number.POSITIVE_INFINITY,
        },
      },
    });
    client.setQueryData(queryKeys.resources.query(SHORTCUTS_QUERY), SAMPLE_SHORTCUTS_PAGE);
    return client;
  }, []);

  const emptyClient = useMemo(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          refetchOnWindowFocus: false,
          staleTime: Number.POSITIVE_INFINITY,
        },
      },
    });
    client.setQueryData(queryKeys.resources.query(SHORTCUTS_QUERY), {
      items: [],
      total: 0,
      limit: 200,
      offset: 0,
    } satisfies ViewResourcePage);
    return client;
  }, []);

  return (
    <ShowcaseFrame
      title="shortcuts widget"
      description="Switch between populated shortcut fixtures and the empty state."
      defaultSurface="frosted-dark"
      controls={
        <ShowcaseSegmentedControl
          label="ShortcutsWidget data state"
          value={dataState}
          onValueChange={setDataState}
          options={DATA_STATE_TABS}
        />
      }
      code={`import ShortcutsWidget from "@/components/widgets/ShortcutsWidget";

<ShortcutsWidget shortcutIds={["shortcut-theme", "shortcut-layout"]} />`}
    >
      <QueryClientProvider client={dataState === "populated" ? populatedClient : emptyClient}>
        <div className="mx-auto max-w-md">
          <ShortcutsWidget
            key={dataState}
            shortcutIds={dataState === "populated" ? SAMPLE_SHORTCUT_IDS : []}
          />
        </div>
      </QueryClientProvider>
    </ShowcaseFrame>
  );
}
