#!/usr/bin/env bun
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { validateIntegrationManifest } from "../integrations-sdk/manifest";
import { createMockRuntime } from "./index";

const [bundle, manifestFile, fixturesFile] = process.argv.slice(2);
if (!bundle || !manifestFile) { console.error("Usage: bun cli.ts <integration module> <manifest.json> [fixtures.json]"); process.exit(1); }
const manifest = validateIntegrationManifest(await Bun.file(manifestFile).json());
const fixtures = fixturesFile ? await Bun.file(fixturesFile).json() : {};
const definition = (await import(resolve(bundle))).default;
const runtime = createMockRuntime({ instanceId: "local-test", manifest, fixtures });
async function run(hook: string) { if (typeof definition[hook] !== "function") { console.log(`No ${hook} hook`); return; } await definition[hook](runtime); console.log(`${hook}: OK`); }
if (!process.stdin.isTTY) { await run("setup"); await run("start"); await run("stop"); }
else { const prompt = createInterface({ input: process.stdin, output: process.stdout }); try { for (;;) { const command = (await prompt.question("Hook (setup/start/stop/dispose/quit): ")).trim(); if (command === "quit") break; if (!["setup", "start", "stop", "dispose"].includes(command)) { console.log("Unknown command"); continue; } try { await run(command); } catch (error) { console.error(error); } } } finally { prompt.close(); } }
