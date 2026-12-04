import "@dashwise/app-icon/material-symbols.css";
import type { IconColor } from "@dashwise/app-icon";
import type { CSSProperties, HTMLAttributes } from "react";

export type MaterialSymbolsIconProps = Omit<HTMLAttributes<HTMLSpanElement>, "color" | "children"> & {
  name: string;
  variant?: "filled" | "outlined";
  size?: number | string;
  color?: IconColor;
};

export function MaterialSymbolsIcon({ name, variant = "filled", size = 24, color = { kind: "theme" }, style, ...props }: MaterialSymbolsIconProps) {
  const gradient = color.kind === "gradient";
  const iconStyle: CSSProperties = {
    ...style,
    fontFamily: '"Dashwise Material Symbols Rounded"',
    fontWeight: "normal",
    fontStyle: "normal",
    fontSize: size,
    lineHeight: 1,
    letterSpacing: "normal",
    textTransform: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    verticalAlign: "middle",
    flexShrink: 0,
    whiteSpace: "nowrap",
    direction: "ltr",
    fontFeatureSettings: '"liga"',
    WebkitFontSmoothing: "antialiased",
    fontVariationSettings: `"FILL" ${variant === "filled" ? 1 : 0}, "wght" 400, "GRAD" 0, "opsz" 24`,
    color: gradient ? "transparent" : color.kind === "solid" ? color.value : "currentColor",
    ...(gradient ? { backgroundImage: `linear-gradient(${color.angle ?? 90}deg, ${color.from}, ${color.to})`, backgroundClip: "text", WebkitBackgroundClip: "text" } : {}),
  };
  return <span aria-hidden={props["aria-label"] || props["aria-labelledby"] ? undefined : true} {...props} style={iconStyle}>{name}</span>;
}

export default MaterialSymbolsIcon;
