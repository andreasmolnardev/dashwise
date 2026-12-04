import { validateIntegrationManifest, type IntegrationManifest } from "../integrations-sdk/manifest";

export class PermissionDeniedError extends Error {
  constructor(public operation: string) { super(`PermissionDeniedError: ${operation}: capability is not granted`); this.name = "PermissionDeniedError"; }
}
export type MockFixture = { status?: number; headers?: Record<string, string>; body?: unknown };
export type MockRuntimeOptions = { instanceId: string; manifest: IntegrationManifest; config?: Record<string, unknown>; secrets?: Record<string, string>; fixtures?: Record<string, MockFixture>; instanceUrl?: string };
/** Create an in-memory runtime; HTTP requests always use local fixtures. */
export function createMockRuntime(options: MockRuntimeOptions) {
  const manifest = validateIntegrationManifest(options.manifest), c = manifest.capabilities;
  const storage = new Map<string, unknown>();
  const deny = (operation: string): never => { throw new PermissionDeniedError(operation); };
  const allowURL = (raw: string, hosts: readonly string[] = []) => {
    let u: URL; try { u = new URL(raw); } catch { return false; }
    if (u.username || u.password) return false;
    return hosts.some((h) => h === "instance_url" ? !!options.instanceUrl && u.origin === new URL(options.instanceUrl).origin : u.hostname.toLowerCase() === h.toLowerCase());
  };
  const requireStorage = (op: string) => { if (!c.storage) deny(op); };
  return {
    instanceId: options.instanceId, config: options.config ?? {}, secrets: { get: async (key: string) => options.secrets?.[key] },
    storage: { get: async (key: string) => { requireStorage("storage.get"); return storage.get(key); }, set: async (key: string, value: unknown) => { requireStorage("storage.set"); storage.set(key, value); }, delete: async (key: string) => { requireStorage("storage.delete"); storage.delete(key); } },
    http: { fetch: async (input: string | URL, init?: RequestInit) => {
      const url = String(input); if (!allowURL(url, c.network)) deny("http.fetch");
      const fixture = options.fixtures?.[`${(init?.method ?? "GET").toUpperCase()} ${url}`];
      if (!fixture) throw new Error(`No fixture for ${(init?.method ?? "GET").toUpperCase()} ${url}`);
      return new Response(typeof fixture.body === "string" ? fixture.body : JSON.stringify(fixture.body ?? null), { status: fixture.status ?? 200, headers: fixture.headers });
    } },
    resources: new Proxy({}, { get: (_, collection: string) => new Proxy({}, { get: (_, method: string) => async () => { if (!c.resources?.includes(collection)) deny(`resources.${collection}.${method}`); return undefined; } }) }),
    activities: new Proxy({}, { get: (_, method: string) => async () => { if (!c.activities) deny(`activities.${method}`); return { id: "mock", duplicate: false }; } }),
    notifications: { send: async () => { if (!c.notifications) deny("notifications.send"); } },
    mcp: { call: async (server: string, tool: string) => { if (!c.mcp?.[server]?.includes(tool)) deny("mcp.call"); throw new Error("No MCP fixture"); } },
    websocket: { connect: async (url: string) => { if (!allowURL(url, c.websockets)) deny("websocket.connect"); throw new Error("WebSocket transport is unavailable in the local mock"); } },
  };
}
