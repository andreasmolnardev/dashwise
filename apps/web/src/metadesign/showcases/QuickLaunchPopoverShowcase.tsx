import { useState } from "react";
import { MaterialSymbolsIcon, QuickLaunchPopover } from "@dashwise/ui";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function QuickLaunchPopoverShowcase() {
  const [selected, setSelected] = useState("home");

  const sections = [
    {
      title: "Apps",
      items: [
        {
          label: "Home",
          icon: <MaterialSymbolsIcon name="home" size={20} />,
          current: selected === "home",
          onSelect: () => setSelected("home"),
        },
        {
          label: "Monitoring",
          icon: <MaterialSymbolsIcon name="monitoring" size={20} />,
          current: selected === "monitoring",
          onSelect: () => setSelected("monitoring"),
        },
        {
          label: "Links",
          icon: <MaterialSymbolsIcon name="link" size={20} />,
          current: selected === "links",
          onSelect: () => setSelected("links"),
        },
        {
          label: "News",
          icon: <MaterialSymbolsIcon name="newspaper" size={20} />,
          current: selected === "news",
          onSelect: () => setSelected("news"),
        },
      ],
    },
    {
      title: "System",
      items: [
        {
          label: "Settings",
          icon: <MaterialSymbolsIcon name="settings" size={20} />,
          current: selected === "settings",
          onSelect: () => setSelected("settings"),
        },
      ],
    },
  ];

  return (
    <ShowcaseFrame
      title="interactive popover"
      description="Click the trigger to inspect sections, current state, and frosted menu styling."
      defaultSurface="frosted-dark"
      code={`import { MaterialSymbolsIcon, QuickLaunchPopover } from "@dashwise/ui";

<QuickLaunchPopover
  name="dashwise"
  logo={<MaterialSymbolsIcon name="grid_view" size={18} />}
  sections={sections}
/>`}
    >
      <div className="flex flex-col items-start gap-4 pt-4">
        <QuickLaunchPopover
          name="dashwise"
          logo={<MaterialSymbolsIcon name="grid_view" size={18} />}
          sections={sections}
        />
        <span className="font-mono text-xs opacity-70">selected: {selected}</span>
      </div>
    </ShowcaseFrame>
  );
}
