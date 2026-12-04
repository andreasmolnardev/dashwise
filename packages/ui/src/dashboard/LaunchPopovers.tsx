import type { ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "../components/popover";
import { MaterialSymbolsIcon } from "./MaterialSymbolsIcon";

export type LaunchItem = { label: string; icon: ReactNode; onSelect: () => void; current?: boolean; isDefault?: boolean; actions?: { label: string; icon: string; destructive?: boolean; disabled?: boolean; onSelect: () => void }[] };
function LaunchPopover({ trigger, triggerClassName, alignOffset = 0, label, sections, footer, open, onOpenChange }: { trigger: ReactNode; triggerClassName?: string; alignOffset?: number; label: string; sections: { title: string; headerAction?: ReactNode; items: LaunchItem[] }[]; footer?: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return <Popover open={open} onOpenChange={onOpenChange}><PopoverTrigger asChild><button type="button" aria-label={label} className={triggerClassName ?? "inline-flex items-center gap-2 font-semibold"}>{trigger}</button></PopoverTrigger><PopoverContent side="top" align="start" alignOffset={alignOffset} collisionPadding={16} sideOffset={12} className="dw-launch-popover frosted w-[min(16rem,calc(100vw-1rem))] border-white/10 p-2 text-foreground shadow-2xl"><div className="flex flex-col gap-2">{sections.map(section => <div key={section.title}><div className="flex items-center justify-between px-2.5 py-1"><h2 className="text-xs font-medium text-white/60">{section.title}</h2>{section.headerAction}</div><div className="flex flex-col gap-0.5">{section.items.map(item => <div key={item.label} className="group relative flex items-center rounded-xl transition hover:bg-white/10 has-[button[aria-current=page]]:bg-white/15"><button type="button" aria-current={item.current ? "page" : undefined} onClick={() => { item.onSelect(); onOpenChange?.(false); }} className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2 text-left text-sm font-medium">{item.icon}<span className="truncate">{item.label}</span>{item.isDefault && <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70">default</span>}</button>{item.actions && item.actions.length > 0 && <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label={`Actions for ${item.label}`} onClick={e => e.stopPropagation()} className="mr-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-white/70 opacity-0 transition hover:bg-white/15 hover:text-white group-hover:opacity-100 data-[state=open]:opacity-100"><MaterialSymbolsIcon name="more_horiz" size={18} /></button></DropdownMenuTrigger><DropdownMenuContent align="end" side="right" className="frosted min-w-40 border-white/10 text-foreground">{item.actions.map(action => <DropdownMenuItem key={action.label} disabled={action.disabled} onClick={() => action.onSelect()} className={action.destructive ? "text-red-300 focus:text-red-200" : undefined}><MaterialSymbolsIcon name={action.icon} size={16} />{action.label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>}</div>)}</div></div>)}{footer}</div></PopoverContent></Popover>;
}
export function QuickLaunchPopover({ name = "dashwise", logo, sections, open, onOpenChange }: { name?: string; logo: ReactNode; sections: { title: string; items: LaunchItem[] }[]; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return <LaunchPopover trigger={<>{logo}<span>{name}</span></>} triggerClassName="inline-flex items-center gap-2 font-semibold" label="Open quick launch menu" sections={sections} open={open} onOpenChange={onOpenChange} />;
}
export function PageSwitcherPopover({ page, pages, defaultPage, onSelect, onCreate, onRename, onSetDefault, onDelete, onOpenFrame, open, onOpenChange }: { page: string; pages: string[]; defaultPage?: string; onSelect: (page: string) => void; onCreate?: () => void; onRename?: (page: string) => void; onSetDefault?: (page: string) => void; onDelete?: (page: string) => void; onOpenFrame?: () => void; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const effectiveDefault = defaultPage ?? pages[0];
  const items: LaunchItem[] = pages.map(value => ({
    label: value,
    icon: <MaterialSymbolsIcon name="home" size={20} />,
    current: value === page,
    isDefault: value === effectiveDefault,
    onSelect: () => onSelect(value),
    actions: [
      ...(onRename ? [{ label: "Rename", icon: "edit", onSelect: () => onRename(value) }] : []),
      ...(onSetDefault ? [{ label: "Make default", icon: "star", disabled: value === effectiveDefault, onSelect: () => onSetDefault(value) }] : []),
      ...(onDelete ? [{ label: "Delete page", icon: "delete", destructive: true, disabled: pages.length <= 1, onSelect: () => onDelete(value) }] : []),
    ],
  }));
  const headerAction = onCreate ? (
    <button type="button" aria-label="New page" onClick={() => { onCreate(); onOpenChange?.(false); }} className="flex h-6 w-6 items-center justify-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white">
      <MaterialSymbolsIcon name="add" size={16} />
    </button>
  ) : undefined;
  const footer = onOpenFrame ? (
    <div className="border-t border-white/10 pt-1.5">
      <button type="button" onClick={() => { onOpenFrame(); onOpenChange?.(false); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-white/60 transition hover:bg-white/10 hover:text-white">
        <MaterialSymbolsIcon name="desktop_windows" size={15} />
        <span>Smart Frame</span>
      </button>
    </div>
  ) : undefined;
  return <LaunchPopover trigger={<><span className="opacity-60">/</span>{page}</>} triggerClassName="inline-flex items-center gap-0 font-medium text-white/80" alignOffset={-140} label={`Switch page, current page ${page}`} sections={[{ title: "Pages", headerAction, items }]} footer={footer} open={open} onOpenChange={onOpenChange} />;
}
