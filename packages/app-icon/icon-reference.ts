export type IconColor =
  | { kind: "theme" }
  | { kind: "solid"; value: string }
  | { kind: "gradient"; from: string; to: string; angle?: number };

export type IconReference = {
  source: "material" | "selfhst" | "emoji" | "url" | "favicon";
  value: string;
  variant?: "filled" | "outlined";
  color?: IconColor;
};

const PREFIX = "icon-reference:";
const sources = new Set(["material", "selfhst", "emoji", "url", "favicon"]);

/** Parse a stored string. Unrecognized legacy identifiers stay intact as URL-source values. */
export function parseLegacyIcon(value: string): IconReference {
  if (value.startsWith(PREFIX)) {
    try {
      const parsed: unknown = JSON.parse(value.slice(PREFIX.length));
      if (isIconReference(parsed)) return parsed;
    } catch { /* Preserve malformed or future encodings as legacy values. */ }
  }
  if (value.startsWith("favicon:")) return { source: "favicon", value: value.slice(8) };
  if (value.startsWith("material:")) return { source: "material", value: value.slice(9) };
  if (value.startsWith("selfhst:")) return { source: "selfhst", value: value.slice(8) };
  if (value.startsWith("emoji:")) return { source: "emoji", value: value.slice(6) };
  // Keep the url: prefix and Iconify identifiers intact for legacy renderers.
  if (/^(?:url:|https?:|data:|blob:|\/)/i.test(value) || /^[\w-]+:/.test(value)) {
    return { source: "url", value };
  }
  if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(value)) return { source: "emoji", value };
  return { source: "selfhst", value };
}

/** Serialize without dropping source, variant, color, or legacy identifier text. */
export function serializeIconReference(reference: IconReference): string {
  return PREFIX + JSON.stringify(reference);
}

function isIconReference(value: unknown): value is IconReference {
  if (!value || typeof value !== "object") return false;
  const ref = value as Record<string, unknown>;
  if (typeof ref.source !== "string" || !sources.has(ref.source) || typeof ref.value !== "string") return false;
  if (ref.variant !== undefined && ref.variant !== "filled" && ref.variant !== "outlined") return false;
  if (ref.color === undefined) return true;
  if (!ref.color || typeof ref.color !== "object") return false;
  const color = ref.color as Record<string, unknown>;
  return color.kind === "theme" ||
    (color.kind === "solid" && typeof color.value === "string") ||
    (color.kind === "gradient" && typeof color.from === "string" && typeof color.to === "string" &&
      (color.angle === undefined || (typeof color.angle === "number" && Number.isFinite(color.angle))));
}
