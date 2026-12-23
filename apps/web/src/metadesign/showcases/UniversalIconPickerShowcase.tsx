import { useState } from "react";
import { UniversalIconPicker, type IconReference } from "@/components/settings/UniversalIconPicker";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function UniversalIconPickerShowcase() {
  const [value, setValue] = useState<IconReference | null>({
    source: "material",
    value: "home",
    variant: "filled",
  });

  return (
    <ShowcaseFrame
      title="popover & modal modes"
      description="Live icon picker supporting Material Symbols, selfh.st catalog, emojis, and URLs."
      defaultSurface="frosted-dark"
      code={`import { UniversalIconPicker, type IconReference } from "@/components/settings/UniversalIconPicker";

<UniversalIconPicker value={value} onChange={setValue} mode="popover" />`}
    >
      <div className="flex flex-wrap items-center gap-4">
        <UniversalIconPicker value={value} onChange={setValue} mode="popover" />
        <UniversalIconPicker value={value} onChange={setValue} mode="modal" />
        <span className="font-mono text-xs opacity-70">
          selected: {value ? `${value.source}:${value.value}` : "none"}
        </span>
      </div>
    </ShowcaseFrame>
  );
}
