import type { CSSProperties, ReactNode } from "react";

export type ClockDisplayProps = {
  time: string;
  className?: string;
  style?: CSSProperties;
  outlineEnabled?: boolean;
  outlineColor?: string;
  outlineWidth?: number;
};

/** The caller owns time formatting, font loading and appearance preferences. */
export function ClockDisplay({ time, className, style, outlineEnabled, outlineColor = "#000000", outlineWidth = 1 }: ClockDisplayProps) {
  const letterStyle: CSSProperties = {
    display: "inline-block", position: "relative",
    ...(outlineEnabled ? { WebkitTextStroke: `${outlineWidth}px ${outlineColor}` } : {}),
  };
  return <div className={className} style={style}>{time.split("").map((char, i) => <span key={i} style={char !== " " ? letterStyle : { margin: "0 4px" }}>{char}</span>)}</div>;
}

export type ActivityClockItem = { id: string; content: ReactNode };
export function ActivityClock({ clock, items = [], className, itemsClassName, itemClassName }: { clock: ReactNode; items?: ActivityClockItem[]; className?: string; itemsClassName?: string; itemClassName?: string }) {
  return <section className={className} aria-label="Activity clock">{clock}{items.length > 0 && <div className={itemsClassName}>{items.map((item, i) => <span className={itemClassName} key={item.id}>{i > 0 && <span aria-hidden="true" className="opacity-50 mx-1">∙</span>}{item.content}</span>)}</div>}</section>;
}
