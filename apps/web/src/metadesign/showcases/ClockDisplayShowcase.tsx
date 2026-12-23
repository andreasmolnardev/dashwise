import { ActivityClock, ClockDisplay } from "@dashwise/ui";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function ClockDisplayShowcase() {
  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="clock display"
        description="Per-character clock rendering with optional outline stroke."
        defaultSurface="frosted-dark"
        code={`import { ClockDisplay } from "@dashwise/ui";

<ClockDisplay time="09:41" className="text-6xl font-semibold tabular-nums" />
<ClockDisplay
  time="23:15"
  outlineEnabled
  outlineColor="#7dd3fc"
  outlineWidth={1.5}
  className="text-6xl font-semibold tabular-nums text-transparent"
/>`}
      >
        <div className="flex flex-col gap-6">
          <ClockDisplay time="09:41" className="text-6xl font-semibold tabular-nums" />
          <ClockDisplay
            time="23:15"
            outlineEnabled
            outlineColor="#7dd3fc"
            outlineWidth={1.5}
            className="text-6xl font-semibold tabular-nums text-transparent"
          />
        </div>
      </ShowcaseFrame>

      <ShowcaseFrame
        title="activity clock"
        description="Clock paired with inline activity summary items."
        defaultSurface="frosted-dark"
      >
        <ActivityClock
          className="flex flex-col items-center gap-2 text-center"
          clock={<ClockDisplay time="14:08" className="text-5xl font-semibold tabular-nums" />}
          itemsClassName="flex flex-wrap items-center justify-center text-sm opacity-80"
          items={[
            { id: "weather", content: "18° cloudy" },
            { id: "alerts", content: "2 hosts healthy" },
            { id: "date", content: "tue 22 dec" },
          ]}
        />
      </ShowcaseFrame>
    </div>
  );
}
