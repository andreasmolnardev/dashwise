import { useState } from "react";
import { SlidingPillTabs } from "@dashwise/ui";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const BASE_TABS = [
  { value: "overview", label: "overview" },
  { value: "metrics", label: "metrics" },
  { value: "logs", label: "logs" },
];

const DISABLED_TABS = [
  { value: "home", label: "home" },
  { value: "media", label: "media" },
  { value: "lab", label: "lab", disabled: true },
];

export default function SlidingPillTabsShowcase() {
  const [value, setValue] = useState("overview");
  const [secondaryValue, setSecondaryValue] = useState("home");

  return (
    <div className="space-y-8">
      <ShowcaseFrame
        title="default variant"
        description="Frosted pill indicator over a translucent track."
        defaultSurface="frosted-dark"
        code={`import { SlidingPillTabs } from "@dashwise/ui";

<SlidingPillTabs
  listLabel="Section"
  value={value}
  onValueChange={setValue}
  tabs={[
    { value: "overview", label: "overview" },
    { value: "metrics", label: "metrics" },
    { value: "logs", label: "logs" },
  ]}
/>`}
      >
        <div className="flex flex-col items-center gap-3">
          <SlidingPillTabs
            listLabel="Default tabs example"
            value={value}
            onValueChange={setValue}
            tabs={BASE_TABS}
          />
          <span className="font-mono text-xs opacity-70">active: {value}</span>
        </div>
      </ShowcaseFrame>

      <ShowcaseFrame
        title="secondary variant & disabled item"
        description="Trackless layout with a disabled tab state."
        defaultSurface="frosted-dark"
      >
        <div className="flex justify-center">
          <SlidingPillTabs
            variant="secondary"
            listLabel="Secondary tabs example"
            value={secondaryValue}
            onValueChange={setSecondaryValue}
            tabs={DISABLED_TABS}
          />
        </div>
      </ShowcaseFrame>
    </div>
  );
}
