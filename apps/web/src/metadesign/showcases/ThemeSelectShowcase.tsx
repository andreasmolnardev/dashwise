import ThemeSelectComponent from "@/components/settings/ThemeSelect";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function ThemeSelectShowcase() {
  return (
    <ShowcaseFrame
      title="theme select"
      description="Accent color, theme mode, and link tile style selector used in Settings and Onboarding."
      defaultSurface="frosted-dark"
      code={`import ThemeSelectComponent from "@/components/settings/ThemeSelect";

<ThemeSelectComponent />`}
    >
      <ThemeSelectComponent />
    </ShowcaseFrame>
  );
}
