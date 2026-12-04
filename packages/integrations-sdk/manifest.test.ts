import { expect, test } from "bun:test";
import { validateIntegrationManifest } from "./manifest";
test("validates static capabilities and rejects unknown permissions", () => {
  expect(validateIntegrationManifest({ id: "demo", version: "1", capabilities: { network: ["example.com"] } }).id).toBe("demo");
  expect(() => validateIntegrationManifest({ id: "demo", version: "1", capabilities: { network: ["https://example.com"] } })).toThrow();
  expect(() => validateIntegrationManifest({ id: "demo", version: "1", capabilities: { surprise: true } })).toThrow();
});
