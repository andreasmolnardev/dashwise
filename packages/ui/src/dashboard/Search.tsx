import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../components/dialog";
import { cn } from "../utils";

export function SearchTrigger({ onClick, hidden, className }: { onClick: () => void; hidden?: boolean; className?: string }) {
  return <button type="button" onClick={onClick} aria-label="Open search" aria-keyshortcuts="Meta+K Control+K" className={cn("frosted flex w-full max-w-[300px] items-center justify-between rounded-full px-4 py-2 text-left text-sm transition-opacity", hidden && "pointer-events-none opacity-0", className)}>Search... <kbd className="text-xs opacity-60">⌘ K</kbd></button>;
}

export function SpotlightSearchDialog({ open, onOpenChange, children, className }: { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; className?: string }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent showCloseButton={false} className={cn("dw-spotlight frosted fixed h-[min(80vh,calc(100dvh-1rem))] max-h-[calc(100dvh-1rem)] w-[min(800px,calc(100vw-2rem))] max-w-none grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-3xl p-0 text-foreground shadow-2xl sm:max-w-none", className)}><DialogTitle className="sr-only">Search</DialogTitle><DialogDescription className="sr-only">Search dashboard links and integrations</DialogDescription>{children}</DialogContent></Dialog>;
}
