import { expect, test } from "bun:test";
import { createMockRuntime, PermissionDeniedError } from "./index";
test("mock enforces grants and never fetches without a fixture", async () => {
 const runtime = createMockRuntime({ instanceId: "one", manifest: { id: "demo", version: "1", capabilities: { network: ["example.com"] } } });
 await expect(runtime.storage.get("key")).rejects.toBeInstanceOf(PermissionDeniedError);
 await expect(runtime.http.fetch("https://example.com/")).rejects.toThrow("No fixture");
 await expect(runtime.http.fetch("https://other.com/")).rejects.toBeInstanceOf(PermissionDeniedError);
});
