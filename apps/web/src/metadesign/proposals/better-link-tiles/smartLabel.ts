/**
 * Estimates relative visual width of a string in proportional sans-serif UI text.
 * Narrow glyphs (`i`, `l`, `t`, space) count less; wide glyphs (`m`, `w`, `M`, `W`) count more.
 */
export function estimateTextWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    if (ch === " ") width += 0.45;
    else if (/[ilI1!.,:;'`|]/.test(ch)) width += 0.48;
    else if (/[fjrt()[\]{}]/.test(ch)) width += 0.65;
    else if (/[mwMW]/.test(ch)) width += 1.38;
    else if (/[A-Z]/.test(ch)) width += 1.08;
    else width += 0.92;
  }
  return width;
}

const ELLIPSIS = "…";
// "…" occupies roughly 2–3 narrow/average letters depending on surrounding glyphs.
const ELLIPSIS_WIDTH = 1.65;

export interface SmartLabelOptions {
  /** Approximate visual-width budget per line (in avg-character units). */
  maxLineWidth?: number;
  /** Maximum number of rendered lines (1–3). */
  maxLines?: number;
  /** Extra overflow allowed to avoid 1–2 letter orphans or pointless ellipses. */
  orphanTolerance?: number;
}

function truncateLine(
  text: string,
  maxWidth: number,
  orphanTolerance: number,
): { text: string; truncated: boolean } {
  const fullWidth = estimateTextWidth(text);
  // Don't replace a tiny tail with "…" when the ellipsis costs nearly as much space.
  if (fullWidth <= maxWidth + orphanTolerance) {
    return { text, truncated: false };
  }

  let acc = "";
  let width = 0;
  for (const ch of text) {
    const chWidth = estimateTextWidth(ch);
    if (width + chWidth + ELLIPSIS_WIDTH > maxWidth) break;
    acc += ch;
    width += chWidth;
  }

  const trimmed = acc.trimEnd();
  const remainder = text.slice(trimmed.length).trimStart();
  const remainderWidth = estimateTextWidth(remainder);

  if (remainderWidth <= ELLIPSIS_WIDTH + orphanTolerance * 0.35) {
    return { text, truncated: false };
  }

  return { text: `${trimmed}${ELLIPSIS}`, truncated: true };
}

function splitSingleWord(word: string, maxWidth: number, orphanTolerance: number): string[] {
  const totalWidth = estimateTextWidth(word);
  // Avoid stranding 1–2 characters on a second line (e.g. "Grafan / a", "TrueNA / S").
  if (totalWidth <= maxWidth + orphanTolerance) {
    return [word];
  }

  const mid = word.length / 2;
  const candidates: number[] = [];
  for (let i = 2; i < word.length - 1; i++) {
    const prev = word[i - 1];
    const curr = word[i];
    if (prev === "-" || prev === "_" || (/[a-z]/.test(prev) && /[A-Z]/.test(curr))) {
      candidates.push(i);
    }
  }

  const splitAt =
    candidates.length > 0
      ? candidates.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0]
      : Math.max(3, Math.min(word.length - 3, Math.round(mid)));

  return [word.slice(0, splitAt), word.slice(splitAt)];
}

/**
 * Splits a link tile label into balanced lines without mid-word breaks or pointless ellipses.
 */
export function formatLinkTileLabel(
  raw: string,
  { maxLineWidth = 9.4, maxLines = 2, orphanTolerance = 2.15 }: SmartLabelOptions = {},
): { lines: string[]; truncated: boolean } {
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (!normalized) return { lines: [], truncated: false };

  if (maxLines <= 1) {
    const single = truncateLine(normalized, maxLineWidth, orphanTolerance);
    return { lines: [single.text], truncated: single.truncated };
  }

  if (estimateTextWidth(normalized) <= maxLineWidth + 0.5) {
    return { lines: [normalized], truncated: false };
  }

  const words = normalized.split(" ");

  if (words.length === 1) {
    const parts = splitSingleWord(words[0], maxLineWidth, orphanTolerance);
    if (parts.length === 1) {
      return { lines: parts, truncated: false };
    }
    const last = truncateLine(parts[parts.length - 1], maxLineWidth + 0.8, orphanTolerance);
    return { lines: [...parts.slice(0, -1), last.text], truncated: last.truncated };
  }

  // Greedy balanced wrap when maxLines >= 3.
  if (maxLines >= 3) {
    const lines: string[] = [];
    let current = "";
    let index = 0;

    while (index < words.length && lines.length < maxLines - 1) {
      const next = current ? `${current} ${words[index]}` : words[index];
      if (!current || estimateTextWidth(next) <= maxLineWidth + 0.6) {
        current = next;
        index += 1;
      } else {
        lines.push(current);
        current = "";
      }
    }

    const remainder = [current, ...words.slice(index)].filter(Boolean).join(" ");
    const last = truncateLine(remainder, maxLineWidth + 0.8, orphanTolerance);
    return { lines: [...lines, last.text], truncated: last.truncated };
  }

  // For 2 lines, choose the most balanced word-boundary split.
  let bestSplit = 1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(" ");
    const right = words.slice(i).join(" ");
    const leftW = estimateTextWidth(left);
    const rightW = estimateTextWidth(right);
    const overflowPenalty =
      Math.max(0, leftW - maxLineWidth) * 3 + Math.max(0, rightW - maxLineWidth) * 2;
    const balancePenalty = Math.abs(leftW - rightW);
    const score = overflowPenalty + balancePenalty;
    if (score < bestScore) {
      bestScore = score;
      bestSplit = i;
    }
  }

  const line1 = words.slice(0, bestSplit).join(" ");
  const line2 = truncateLine(words.slice(bestSplit).join(" "), maxLineWidth + 0.8, orphanTolerance);
  return { lines: [line1, line2.text], truncated: line2.truncated };
}
