import { useState } from "react";
import TabSwitcher from "@/components/common/TabSwitcher";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const ITEMS = [
  { value: "general", label: "general" },
  { value: "engines", label: "engines" },
  { value: "bangs", label: "bangs" },
];

export default function TabSwitcherShowcase() {
  const [value, setValue] = useState("general");

  return (
    <ShowcaseFrame
      title="items mode"
      description="Frosted pill switcher rendered with the items prop."
      defaultSurface="frosted-dark"
      code={`import TabSwitcher from "@/components/common/TabSwitcher";

<TabSwitcher
  value={value}
  onValueChange={setValue}
  items={[
    { value: "general", label: "general" },
    { value: "engines", label: "engines" },
    { value: "bangs", label: "bangs" },
  ]}
/>`}
    >
      <div className="flex flex-col items-center gap-3">
        <TabSwitcher
          value={value}
          onValueChange={setValue}
          items={ITEMS}
          className="justify-center"
        />
        <span className="block font-mono text-xs opacity-70">active: {value}</span>
      </div>
    </ShowcaseFrame>
  );
}
