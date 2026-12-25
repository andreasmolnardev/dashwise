import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../components/dialog";
import { MaterialSymbolsIcon } from "./MaterialSymbolsIcon";
import { cn } from "../utils";

export function SearchTrigger({ onClick, hidden, className }: { onClick: () => void; hidden?: boolean; className?: string }) {
  const isApple = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <button type="button" onClick={onClick} aria-label="Open search" aria-keyshortcuts="Meta+K Control+K"
      className={cn("dw-search-trigger frosted flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm transition-colors", hidden && "pointer-events-none opacity-0", className)}>
      <MaterialSymbolsIcon name="search" size={22} />
      <span className="min-w-0 flex-1 truncate">Search links and commands</span>
      <kbd className="hidden rounded-md border border-white/15 bg-white/10 px-2 py-1 font-mono text-xs sm:block">{isApple ? "⌘ K" : "Ctrl K"}</kbd>
    </button>
  );
}

export function SpotlightSearchDialog({ open, onOpenChange, children, className }: { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; className?: string }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent showCloseButton={false} className={cn("dw-spotlight frosted fixed h-[min(80vh,calc(100dvh-1rem))] max-h-[calc(100dvh-1rem)] w-[min(800px,calc(100vw-2rem))] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-3xl p-0 text-foreground shadow-2xl sm:max-w-none", className)}><DialogTitle className="sr-only">Search</DialogTitle><DialogDescription className="sr-only">Search dashboard links and integrations</DialogDescription>{children}</DialogContent></Dialog>;
}
