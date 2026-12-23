import ResourceList from "@/components/views/ResourceList";
import type { ViewResourcePage } from "@/lib/viewsApi";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const SAMPLE_PAGE: ViewResourcePage = {
  total: 3,
  limit: 10,
  offset: 0,
  items: [
    {
      id: "res-1",
      type: "service.monitor",
      provider: "dashwise",
      providerInstanceId: "monitoring",
      providerResourceId: "pve-01",
      capabilities: ["health", "latency"],
      state: "healthy",
      data: {
        name: "Proxmox VE",
        url: "https://pve.local:8006",
        latencyMs: 12,
        uptime: "42d 7h",
      },
      createdAt: "2026-10-01T12:00:00Z",
      updatedAt: "2026-12-22T22:55:00Z",
    },
    {
      id: "res-2",
      type: "service.monitor",
      provider: "dashwise",
      providerInstanceId: "monitoring",
      providerResourceId: "nas-01",
      capabilities: ["health", "storage"],
      state: "warning",
      data: {
        name: "TrueNAS Scale",
        url: "https://nas.local",
        poolUsage: "84%",
      },
      createdAt: "2026-09-14T08:00:00Z",
      updatedAt: "2026-12-22T22:50:00Z",
    },
    {
      id: "res-3",
      type: "media.server",
      provider: "jellyfin",
      providerInstanceId: "jellyfin-main",
      providerResourceId: "jf-1",
      capabilities: ["stream", "library"],
      state: "healthy",
      data: {
        name: "Jellyfin",
        activeStreams: 2,
        movies: 418,
      },
      createdAt: "2026-08-20T18:00:00Z",
      updatedAt: "2026-12-22T22:45:00Z",
    },
  ],
};

export default function ResourceListShowcase() {
  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="default list renderer"
        description="Frosted resource cards with state badges, type/provider chips, and key/value attributes."
        defaultSurface="frosted-dark"
        code={`import ResourceList from "@/components/views/ResourceList";

<ResourceList page={samplePage} presentation={{ type: "list" }} />`}
      >
        <ResourceList page={SAMPLE_PAGE} presentation={{ type: "list" }} />
      </ShowcaseFrame>

      <ShowcaseFrame
        title="table & article-list renderers"
        description="Alternate presentation modes supported by ResourceList."
        defaultSurface="frosted-dark"
      >
        <div className="space-y-6">
          <ResourceList
            page={SAMPLE_PAGE}
            presentation={{ type: "table", columns: ["name", "type", "provider", "state"] }}
          />
          <ResourceList page={{ items: [] , total: 0, limit: 10, offset: 0 }} presentation={{ type: "list" }} />
        </div>
      </ShowcaseFrame>
    </div>
  );
}
