"use client";
import { useLocalization } from "@/context/LocalizationContext";
import { loadFont } from "@/lib/loadFont";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { ClockAppearance } from "../settings/ClockFontSelectionCarousel";
import useAuth from "@/context/useAuth";
import { ClockDisplay } from "@dashwise/ui";

type ClockWidgetProps = {
  showDate?: boolean;
  format?: "24h" | "12h";
  font?: string;
  weight?: string | number;
  color?: string;
  letterSpacing?: number;
  opacity?: number;
  outlineEnabled?: boolean;
  outlineColor?: string;
  outlineWidth?: number;
  className?: string;
  isPreview?: boolean;
  style?: React.CSSProperties;
};

type FontEntry = {
  name: string;
  path: string;
};

export default function ClockWidget({
  showDate,
  format,
  font: propFont,
  weight,
  color: propColor,
  letterSpacing,
  opacity,
  outlineEnabled,
  outlineColor,
  outlineWidth,
  className,
  isPreview,
  style,
}: ClockWidgetProps) {
  const [time, setTime] = useState("");
  const { user } = useAuth();
  const [date, setDate] = useState("");
  const { formatTime, timeFormat, locale } = useLocalization();

  const [internalFont, setInternalFont] = useState<FontEntry>();

  const clockAppearance = user?.appearancePreferences?.clock as ClockAppearance | undefined;

  // Fetch font list and add "Default" option
  useEffect(() => {
    let mounted = true;
    fetch("/fonts/index.json")
      .then((r) => r.json())
      .then((data: FontEntry[]) => {
        if (!mounted) return;
        const fixed = data.map((f: FontEntry) => ({ name: f.name, path: f.path }));
        const fontNameToUse = propFont || clockAppearance?.defaultFont;
        const foundFont = fixed.find(item => (item.name === fontNameToUse));
        
        if (foundFont) {
          loadFont(foundFont.name, foundFont.path);
          setInternalFont(foundFont);
        } else {
          setInternalFont({ name: "Default", path: "" });
        }
      })
      .catch((e) => console.error("Failed to load fonts", e));

    return () => {
      mounted = false;
    };
  }, [propFont, clockAppearance?.defaultFont]);


  useEffect(() => {
    const dateFormatter = showDate ? new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }) : null;
    const updateTime = () => {
      const now = new Date();
      if (dateFormatter) setDate(dateFormatter.format(now));
      const resolvedFormat = format || (timeFormat === "12-hour" ? "12h" : "24h");
      setTime(formatTime(now, { hourCycle: resolvedFormat === "12h" ? "h12" : "h23" }));
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, [format, formatTime, timeFormat, showDate, locale]);

  const finalStyle: React.CSSProperties = {
    fontFamily: internalFont?.name !== "Default" ? `"${internalFont?.name}", system-ui` : undefined,
    fontWeight: weight ?? clockAppearance?.fontWeight ?? (internalFont?.name === "Default" ? 600 : 500),
    letterSpacing: letterSpacing ?? clockAppearance?.letterSpacing ? `${letterSpacing ?? clockAppearance?.letterSpacing}px` : undefined,
    color: propColor ?? clockAppearance?.color,
    opacity: opacity ?? clockAppearance?.opacity,
    ...(style ?? {}),
  };

  return (
    <>
      <ClockDisplay
        time={time}
        className={cn(isPreview ? "text-2xl text-center p-1 leading-none whitespace-nowrap" : "text-6xl text-center p-4 whitespace-nowrap", className)}
        style={finalStyle}
        outlineEnabled={outlineEnabled ?? clockAppearance?.outlineEnabled}
        outlineWidth={outlineWidth ?? clockAppearance?.outlineWidth}
        outlineColor={outlineColor ?? clockAppearance?.outlineColor}
      />
      {showDate && <div className="mb-3 text-base font-medium text-white/85">{date}</div>}
    </>
  );
}
