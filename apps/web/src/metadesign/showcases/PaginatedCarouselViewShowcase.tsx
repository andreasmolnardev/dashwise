import { PaginatedCarouselViewComponent } from "@/components/widgets/PaginatedCarouselView";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const SAMPLE_ITEMS = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  label: `Service ${index + 1}`,
  meta: `10.0.0.${index + 10}`,
}));

export default function PaginatedCarouselViewShowcase() {
  return (
    <ShowcaseFrame
      title="responsive paginated grid"
      description="Scroll horizontally or use pagination dots to move across pages."
      defaultSurface="frosted-dark"
      code={`import { PaginatedCarouselViewComponent } from "@/components/widgets/PaginatedCarouselView";

<PaginatedCarouselViewComponent minCols={2} maxCols={4} maxRows={2} rowHeight={72}>
  {items.map((item) => (
    <div key={item.id} className="frosted dw-tile p-3">{item.label}</div>
  ))}
</PaginatedCarouselViewComponent>`}
    >
      <PaginatedCarouselViewComponent minCols={2} maxCols={3} maxRows={2} rowHeight={76} minColWidth={160}>
        {SAMPLE_ITEMS.map((item) => (
          <div key={item.id} className="frosted dw-tile flex h-full flex-col justify-center p-3">
            <div className="text-sm font-medium">{item.label}</div>
            <div className="font-mono text-xs opacity-65">{item.meta}</div>
          </div>
        ))}
      </PaginatedCarouselViewComponent>
    </ShowcaseFrame>
  );
}
