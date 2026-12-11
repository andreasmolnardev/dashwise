import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import ClockWidget from "./ClockWidget";
import { ActivityClock } from "@dashwise/ui";

export type ActivityClockAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
};

export type ActivityClockPill = {
  id: string;
  icon?: ReactNode;
  label: string;
  statusText?: string;
  /** Progress as a percentage from 0 to 100. */
  progress?: number;
  state?: "running" | "paused" | "completed" | "failed" | "cancelled";
  actions?: ActivityClockAction[];
};

export type ActivityClockGlanceable = {
  id: string;
  icon?: ReactNode;
  label: string;
};

export type ActivityClockWidgetProps = {
  /** Activities are shown in the priority order supplied by the caller. */
  activities?: ActivityClockPill[];
  glanceables?: ActivityClockGlanceable[];
  pinnedGlanceables?: ActivityClockGlanceable[];
  maxPills?: number;
  layout?: "default" | "compact";
  className?: string;
  clockProps?: ComponentProps<typeof ClockWidget>;
};

const pillClass = "flex min-w-0 items-center gap-2 px-1 py-1 text-sm";

function ActivityPill({ activity }: { activity: ActivityClockPill }) {
  const progress = typeof activity.progress === "number" && Number.isFinite(activity.progress)
    ? Math.max(0, Math.min(100, activity.progress))
    : undefined;

  return (
    <div className={cn(pillClass, {
      "border-primary/40": activity.state === "running",
      "border-amber-400/40 text-amber-200": activity.state === "paused",
      "border-emerald-400/40 text-emerald-200": activity.state === "completed",
      "border-red-400/40 text-red-200": activity.state === "failed",
      "opacity-60": activity.state === "cancelled",
    })}>
      {activity.icon && <span aria-hidden="true" className="shrink-0">{activity.icon}</span>}
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-medium">{activity.label}</span>
          {activity.statusText && <span className="truncate text-xs opacity-75">{activity.statusText}</span>}
        </div>
        {progress !== undefined && (
          <Progress value={progress} aria-label={`${activity.label} progress`} className="mt-1 h-1" />
        )}
      </div>
      {activity.actions?.map((action, index) => (
        <Button key={`${action.label}-${index}`} type="button" variant="ghost" size="sm" disabled={action.disabled} onClick={action.onClick} className="h-6 shrink-0 rounded-full px-2 text-xs">
          {action.label}
        </Button>
      ))}
    </div>
  );
}

function GlanceablePill({ glanceable }: { glanceable: ActivityClockGlanceable }) {
  return (
    <div className={cn(pillClass, "text-foreground/75")}>
      {glanceable.icon && <span aria-hidden="true" className="shrink-0">{glanceable.icon}</span>}
      <span className="truncate">{glanceable.label}</span>
    </div>
  );
}

export function ActivityClockWidget({
  activities = [],
  glanceables = [],
  pinnedGlanceables = [],
  maxPills = 3,
  layout = "default",
  className,
  clockProps,
}: ActivityClockWidgetProps) {
  const limit = Number.isFinite(maxPills) ? Math.max(0, Math.floor(maxPills)) : 3;
  const visibleActivities = activities.slice(0, limit);
  const overflowActivities = activities.slice(limit);
  const ambient = activities.length ? pinnedGlanceables : glanceables;

  const items = [
    ...visibleActivities.map((activity) => ({ id: `activity-${activity.id}`, content: <ActivityPill activity={activity} /> })),
    ...(overflowActivities.length ? [{ id: "overflow", content: <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" className="h-auto rounded-full px-2 py-1" aria-label={`${overflowActivities.length} more activities`}>+{overflowActivities.length}</Button></PopoverTrigger><PopoverContent className="frosted w-auto max-w-[min(24rem,90vw)] space-y-2">{overflowActivities.map((activity) => <ActivityPill key={activity.id} activity={activity} />)}</PopoverContent></Popover> }] : []),
    ...ambient.map((glanceable) => ({ id: `glanceable-${glanceable.id}`, content: <GlanceablePill glanceable={glanceable} /> })),
  ];
  return <ActivityClock className={cn("flex items-center justify-center", layout === "compact" ? "flex-wrap gap-x-4" : "flex-col", className)} clock={<ClockWidget {...clockProps} className={cn("text-center", clockProps?.className)} />} items={items} itemsClassName="flex max-w-full flex-wrap items-center justify-center" itemClassName="inline-flex items-center" />;
}

export default ActivityClockWidget;
