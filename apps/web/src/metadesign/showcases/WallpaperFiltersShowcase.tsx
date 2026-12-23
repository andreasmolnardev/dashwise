import WallpaperBlurSliderComponent from "@/components/settings/WallpaperBlurSlider";
import WallpaperBrightnessSliderComponent from "@/components/settings/WallpaperBrightnessSlider";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

export default function WallpaperFiltersShowcase() {
  return (
    <ShowcaseFrame
      title="blur & brightness sliders"
      description="Controls from Settings > Appearance for tuning wallpaper backdrop filters."
      defaultSurface="frosted-dark"
      code={`import WallpaperBlurSliderComponent from "@/components/settings/WallpaperBlurSlider";
import WallpaperBrightnessSliderComponent from "@/components/settings/WallpaperBrightnessSlider";

<WallpaperBlurSliderComponent />
<WallpaperBrightnessSliderComponent />`}
    >
      <div className="space-y-3">
        <WallpaperBlurSliderComponent />
        <WallpaperBrightnessSliderComponent />
      </div>
    </ShowcaseFrame>
  );
}
