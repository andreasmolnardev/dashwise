/** Static permissions reviewed before an integration bundle is loaded. */
export type IntegrationCapabilities = {
  network?: readonly string[];
  websockets?: readonly string[];
  storage?: boolean;
  filesystem?: Readonly<Record<string, "read" | "readwrite">>;
  resources?: readonly string[];
  activities?: boolean;
  notifications?: boolean;
  mcp?: Readonly<Record<string, readonly string[]>>;
};
export type IntegrationManifest = { id: string; version: string; capabilities: IntegrationCapabilities };

/** Validate untrusted manifest.json data. Throws on invalid or unknown properties. */
export function validateIntegrationManifest(value: unknown): IntegrationManifest {
  const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const keys = (v: Record<string, unknown>, allowed: string[]) => {
    for (const key of Object.keys(v)) if (!allowed.includes(key)) throw new Error(`Unknown manifest property: ${key}`);
  };
  const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string" && s.trim().length > 0);
  if (!object(value)) throw new Error("Manifest must be an object");
  keys(value, ["id", "version", "capabilities"]);
  if (typeof value.id !== "string" || !value.id.trim() || typeof value.version !== "string" || !value.version.trim() || !object(value.capabilities)) throw new Error("Manifest requires id, version and capabilities");
  const c = value.capabilities;
  keys(c, ["network", "websockets", "storage", "filesystem", "resources", "activities", "notifications", "mcp"]);
  for (const k of ["network", "websockets", "resources"]) if (k in c && !strings(c[k])) throw new Error(`Invalid ${k}`);
  for (const k of ["network", "websockets"]) if (Array.isArray(c[k]) && c[k].some((h: string) => h !== "instance_url" && /[/:@?#*\s]/.test(h))) throw new Error(`Invalid ${k} host`);
  for (const k of ["storage", "activities", "notifications"]) if (k in c && typeof c[k] !== "boolean") throw new Error(`Invalid ${k}`);
  if ("filesystem" in c && (!object(c.filesystem) || Object.entries(c.filesystem).some(([k, v]) => !k.trim() || (v !== "read" && v !== "readwrite")))) throw new Error("Invalid filesystem");
  if ("mcp" in c && (!object(c.mcp) || Object.entries(c.mcp).some(([k, v]) => !k.trim() || !strings(v) || !v.length))) throw new Error("Invalid mcp");
  return value as IntegrationManifest;
}
