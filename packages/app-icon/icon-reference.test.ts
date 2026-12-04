import { describe, expect, test } from "bun:test";
import { parseLegacyIcon, serializeIconReference, type IconReference } from "./icon-reference";
import { materialSymbols, searchMaterialSymbols } from "./material-symbols";

describe("icon references", () => {
  test.each([
    ["lucide:house", "url"], ["mdi:server", "url"],
    ["https://example.com/icon.png", "url"], ["url:https://example.com/icon.png", "url"],
    ["/icons/png/github-light.png", "url"], ["👩‍💻", "emoji"], ["🇺🇸", "emoji"],
    ["proxmox", "selfhst"],
  ] as const)("preserves legacy %s", (value, source) => {
    const ref = parseLegacyIcon(value);
    expect(ref).toEqual({ source, value });
    expect(parseLegacyIcon(serializeIconReference(ref))).toEqual(ref);
  });
  test("round trips customization and explicit sources", () => {
    const refs: IconReference[] = [
      { source: "material", value: "home", variant: "outlined", color: { kind: "gradient", from: "red", to: "blue", angle: 45 } },
      { source: "material", value: "search", color: { kind: "solid", value: "#abcdef" } },
      { source: "favicon", value: "https://example.com", color: { kind: "theme" } },
    ];
    for (const ref of refs) expect(parseLegacyIcon(serializeIconReference(ref))).toEqual(ref);
    expect(parseLegacyIcon("favicon:https://example.com")).toEqual({ source: "favicon", value: "https://example.com" });
  });
  test("preserves malformed serialized data", () => {
    const value = 'icon-reference:{bad';
    expect(parseLegacyIcon(value)).toEqual({ source: "url", value });
  });
});

describe("material symbol registry", () => {
  test("searches names, categories, aliases and multiple terms", () => {
    expect(materialSymbols.length).toBeGreaterThan(200);
    expect(searchMaterialSymbols("LIGHT MODE").some((icon) => icon.name === "light_mode")).toBe(true);
    expect(searchMaterialSymbols("gear").some((icon) => icon.name === "settings")).toBe(true);
    expect(searchMaterialSymbols("devices server").some((icon) => icon.name === "dns")).toBe(true);
    expect(searchMaterialSymbols("no-such-symbol-xyz")).toEqual([]);
    expect(searchMaterialSymbols("").length).toBe(materialSymbols.length);
    expect(new Set(materialSymbols.map((icon) => icon.name)).size).toBe(materialSymbols.length);
  });
});
