import MonitoringTimeline from "@/components/monitoring/MonitoringTimeline";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const TWO_HOURS_AGO = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
const FORTY_MINS_AGO = new Date(Date.now() - 40 * 60 * 1000).toISOString();

export default function MonitoringTimelineShowcase() {
  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="healthy with recent incident"
        description="Recovered monitor showing the previous outage segment and recovery timestamp."
        defaultSurface="frosted-dark"
        code={`import MonitoringTimeline from "@/components/monitoring/MonitoringTimeline";

<MonitoringTimeline
  status="healthy"
  dateChanged={recoveredAtIso}
  durationChanged={1800}
/>`}
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="text-xs opacity-70">healthy (recovered after 30m downtime)</span>
            <MonitoringTimeline status="healthy" dateChanged={TWO_HOURS_AGO} durationChanged={1800} />
          </div>
          <div className="space-y-2">
            <span className="text-xs opacity-70">down (previously up for 6h)</span>
            <MonitoringTimeline status="down" dateChanged={FORTY_MINS_AGO} durationChanged={21600} />
          </div>
          <div className="space-y-2">
            <span className="text-xs opacity-70">steady healthy (no recorded transitions)</span>
            <MonitoringTimeline status="healthy" />
          </div>
        </div>
      </ShowcaseFrame>
    </div>
  );
}
