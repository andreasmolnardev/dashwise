import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"
import { cn } from "../utils"

export interface SlidingPillTab {
  value: string
  label: React.ReactNode
  disabled?: boolean
  action?: React.ReactNode
}

export interface SlidingPillTabsProps extends Omit<React.ComponentProps<typeof TabsPrimitive.Root>, "children"> {
  tabs: SlidingPillTab[]
  listLabel: string
  variant?: "default" | "secondary"
  renderTab?: (value: string, children: React.ReactNode) => React.ReactNode
}

/** A compact secondary tab selector; render associated panels separately. */
export function SlidingPillTabs({ tabs, listLabel, className, variant = "default", renderTab, ...props }: SlidingPillTabsProps) {
  const listRef = React.useRef<HTMLDivElement>(null)
  const [indicator, setIndicator] = React.useState({ left: 0, width: 0 })

  React.useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const update = () => {
      const active = list.querySelector<HTMLElement>('[data-state="active"]')
      setIndicator(active ? { left: active.parentElement?.offsetLeft ?? active.offsetLeft, width: active.parentElement?.offsetWidth ?? active.offsetWidth } : { left: 0, width: 0 })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(list)
    list.querySelectorAll('[role="tab"]').forEach((tab) => observer.observe(tab))
    const mutations = new MutationObserver(update)
    mutations.observe(list, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
    return () => { observer.disconnect(); mutations.disconnect() }
  }, [tabs])

  return (
    <TabsPrimitive.Root className={className} {...props}>
      <TabsPrimitive.List ref={listRef} aria-label={listLabel} className={cn("relative inline-flex items-center gap-1 p-1", variant === "default" && "bg-white/10")} style={{ borderRadius: "var(--dw-radius-pill)" }}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-1 frosted transition-[left,width] duration-200 motion-reduce:transition-none" style={{ left: indicator.left, width: indicator.width, borderRadius: "var(--dw-radius-pill)", transitionDuration: "var(--dw-anim-duration, 200ms)", transitionTimingFunction: "var(--dw-anim-easing, ease)" }} />
        {tabs.map((tab) => (
          <React.Fragment key={tab.value}>{renderTab ? renderTab(tab.value, <>
          <TabsPrimitive.Trigger value={tab.value} disabled={tab.disabled} className={cn("relative px-5 py-1.5 text-sm text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-white")} style={{ borderRadius: "var(--dw-radius-pill)" }}>
            {tab.label}
          </TabsPrimitive.Trigger>
          {tab.action}
          </>) : <div className="group relative inline-flex shrink-0">
          <TabsPrimitive.Trigger value={tab.value} disabled={tab.disabled} className={cn("relative px-5 py-1.5 text-sm text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-white")} style={{ borderRadius: "var(--dw-radius-pill)" }}>
            {tab.label}
          </TabsPrimitive.Trigger>
          {tab.action}
          </div>}</React.Fragment>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  )
}
