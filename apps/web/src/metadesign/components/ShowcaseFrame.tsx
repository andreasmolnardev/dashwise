import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

type CanvasSurface = "plain" | "frosted-dark" | "frosted-light";

export interface ShowcaseSegmentedOption<T extends string = string> {
  value: T;
  label: string;
}

export function ShowcaseSegmentedControl<T extends string>({
  label,
  value,
  onValueChange,
  options,
}: {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  options: ShowcaseSegmentedOption<T>[];
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-md border border-neutral-200 bg-neutral-50 p-0.5 text-xs dark:border-neutral-800 dark:bg-neutral-900"
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onValueChange(opt.value)}
          className={cn(
            "rounded px-2 py-0.5 transition-colors",
            value === opt.value
              ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
              : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

interface ShowcaseFrameProps {
  title?: string;
  description?: string;
  controls?: ReactNode;
  children: ReactNode;
  code?: string;
  defaultSurface?: CanvasSurface;
  resizable?: boolean;
  minWidth?: number;
  className?: string;
}

const SURFACE_OPTIONS: ShowcaseSegmentedOption<CanvasSurface>[] = [
  { value: "plain", label: "plain" },
  { value: "frosted-dark", label: "glass dark" },
  { value: "frosted-light", label: "glass light" },
];

export function ShowcaseFrame({
  title,
  description,
  controls,
  children,
  code,
  defaultSurface = "plain",
  resizable = false,
  minWidth = 220,
  className,
}: ShowcaseFrameProps) {
  const [surface, setSurface] = useState<CanvasSurface>(defaultSurface);
  const [codeOpen, setCodeOpen] = useState(false);

  const outerRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height?: number } | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
    maxWidth: number;
  } | null>(null);

  useEffect(() => {
    if (!resizable) return;

    const handleMove = (event: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = event.clientX - dragRef.current.startX;
      const dy = event.clientY - dragRef.current.startY;
      const nextWidth = Math.round(
        Math.max(minWidth, Math.min(dragRef.current.maxWidth, dragRef.current.startWidth + dx)),
      );
      const nextHeight = Math.round(Math.max(120, dragRef.current.startHeight + dy));
      setSize({ width: nextWidth, height: nextHeight });
    };

    const handleUp = () => {
      dragRef.current = null;
      document.body.style.cursor = "";
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [resizable, minWidth]);

  const handleResizeStart = (event: React.PointerEvent<HTMLButtonElement>) => {
    const outerWidth = outerRef.current?.clientWidth ?? 800;
    const frame = frameRef.current;
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startWidth: frame?.clientWidth ?? outerWidth,
      startHeight: frame?.clientHeight ?? 200,
      maxWidth: outerWidth,
    };
    document.body.style.cursor = "nwse-resize";
    event.preventDefault();
  };

  return (
    <section ref={outerRef} className="space-y-2.5">
      {(title || description || controls) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {title && (
              <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {resizable && size !== null && (
              <button
                type="button"
                onClick={() => setSize(null)}
                title="Reset container size"
                aria-label="Reset container size"
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-mono text-[11px] text-neutral-600 transition-colors hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
              >
                {size.width}px
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
            {controls}
            <ShowcaseSegmentedControl
              label="Preview surface"
              value={surface}
              onValueChange={setSurface}
              options={SURFACE_OPTIONS}
            />
          </div>
        </div>
      )}

      <div
        ref={frameRef}
        style={
          size
            ? {
                width: `${size.width}px`,
                minHeight: size.height ? `${size.height}px` : undefined,
                maxWidth: "100%",
              }
            : undefined
        }
        className={cn(
          "relative overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800",
          surface === "plain" &&
            "bg-neutral-50/70 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100",
          surface === "frosted-dark" &&
            "frosted-theme-dark bg-[radial-gradient(circle_at_20%_20%,oklch(0.38_0.11_235),oklch(0.18_0.04_265)_60%,oklch(0.12_0.02_280))] text-white",
          surface === "frosted-light" &&
            "frosted-theme-light bg-[radial-gradient(circle_at_20%_20%,oklch(0.84_0.09_225),oklch(0.68_0.08_250)_55%,oklch(0.55_0.08_270))] text-white",
          className,
        )}
      >
        <div className="p-6">{children}</div>

        {resizable && (
          <button
            type="button"
            onPointerDown={handleResizeStart}
            aria-label="Drag bottom-right corner to resize showcase container"
            title="Drag to resize container"
            className="group absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1"
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              fill="none"
              className="text-white/40 transition-colors group-hover:text-white/80"
              aria-hidden
            >
              <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {code && (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setCodeOpen((open) => !open)}
            className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-medium text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            {codeOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            usage
          </button>
          {codeOpen && (
            <pre className="overflow-x-auto border-t border-neutral-200 bg-neutral-50 p-3 font-mono text-xs leading-relaxed text-neutral-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200">
              <code>{code}</code>
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
