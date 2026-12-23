import ProgressWidget from "@/components/widgets/ProgressWidget";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function ProgressWidgetShowcase() {
  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="periods"
        description="Live time-progress bars for day, week, month, and year."
        defaultSurface="frosted-dark"
        code={`import ProgressWidget from "@/components/widgets/ProgressWidget";

<ProgressWidget period="day" />
<ProgressWidget period="week" />
<ProgressWidget period="month" />
<ProgressWidget period="year" />`}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <ProgressWidget period="day" />
          <ProgressWidget period="week" />
          <ProgressWidget period="month" />
          <ProgressWidget period="year" />
        </div>
      </ShowcaseFrame>

      <ShowcaseFrame
        title="display options"
        description="Compact configurations hiding label or percentage."
        defaultSurface="frosted-dark"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <ProgressWidget period="day" showPercentage={false} />
          <ProgressWidget period="day" showLabel={false} showPercentage={true} />
          <ProgressWidget period="day" showLabel={false} showPercentage={false} />
        </div>
      </ShowcaseFrame>
    </div>
  );
}
