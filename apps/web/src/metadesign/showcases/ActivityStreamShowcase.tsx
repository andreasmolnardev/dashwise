import { useState } from "react";
import type { ActivityRecord } from "@dashwise/types";
import { ActivityRow } from "@/components/activity/ActivityStream";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const FIXTURE_ACTIVITIES: ActivityRecord[] = [
  {
    id: "act-1",
    source: "monitoring",
    type: "monitor.recovered",
    severity: "success",
    title: "Proxmox VE is back online",
    description: "Health check responded with 200 OK after 4 minutes of downtime.",
    occurredAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    ownerId: "metadesign-user",
    action: { label: "view monitor", target: "/apps/monitoring" },
  },
  {
    id: "act-2",
    source: "integrations",
    type: "sync.warning",
    severity: "warning",
    title: "Jellyfin sync took longer than expected",
    description: "Completed in 14.2s across 3 media libraries.",
    occurredAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
    ownerId: "metadesign-user",
  },
  {
    id: "act-3",
    source: "monitoring",
    type: "monitor.down",
    severity: "error",
    title: "Backup NAS unreachable",
    description: "Connection timed out after 5000ms.",
    occurredAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    ownerId: "metadesign-user",
  },
  {
    id: "act-4",
    source: "system",
    type: "config.updated",
    severity: "info",
    title: "Dashboard layout saved",
    occurredAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    ownerId: "metadesign-user",
  },
];

export default function ActivityStreamShowcase() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="activity rows (full)"
        description="Deterministic fixture records across all four severity levels."
        defaultSurface="frosted-dark"
        code={`import { ActivityRow } from "@/components/activity/ActivityStream";

<ActivityRow activity={record} onOpenDetail={(id) => {}} />`}
      >
        <div className="divide-y divide-white/10">
          {FIXTURE_ACTIVITIES.map((activity) => (
            <ActivityRow key={activity.id} activity={activity} onOpenDetail={setSelectedId} />
          ))}
        </div>
        {selectedId && (
          <p className="mt-3 font-mono text-xs opacity-70">selected id: {selectedId}</p>
        )}
      </ShowcaseFrame>

      <ShowcaseFrame
        title="activity rows (compact)"
        description="Compact density hiding description text."
        defaultSurface="frosted-dark"
      >
        <div className="divide-y divide-white/10">
          {FIXTURE_ACTIVITIES.map((activity) => (
            <ActivityRow
              key={activity.id}
              activity={activity}
              compact
              onOpenDetail={setSelectedId}
            />
          ))}
        </div>
      </ShowcaseFrame>
    </div>
  );
}
