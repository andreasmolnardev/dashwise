import ClockSelectionCarousel from "@/components/settings/ClockFontSelectionCarousel";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function ClockFontSelectionCarouselShowcase() {
  return (
    <ShowcaseFrame
      title="clock font selection carousel"
      description="Live component from Settings > Appearance. Requires /fonts/index.json for the full font list."
      defaultSurface="frosted-dark"
      code={`import ClockSelectionCarousel from "@/components/settings/ClockFontSelectionCarousel";

<ClockSelectionCarousel />`}
    >
      <ClockSelectionCarousel />
    </ShowcaseFrame>
  );
}
