import { Buffer } from "buffer";
import { ClientResponseError } from "pocketbase";
import { NextRequest, NextResponse } from "next/server";
import { getServerPB } from "@/lib/pb";

const ENDPOINT_TOKEN_REGEX = /\$\{([A-Za-z0-9_]+)\}/g;

class UnauthorizedError extends Error {}

export async function GET(req: NextRequest) {
  try {
    const { pb, userId } = await authenticate(req);
    const url = new URL(req.url);
    const integrationId = url.searchParams.get("id");
    const shouldResolveEndpoints = url.searchParams.get("resolveEndpoints") === "true";

    if (shouldResolveEndpoints && !integrationId) {
      return NextResponse.json({ error: "Missing integration id" }, { status: 400 });
    }

    if (integrationId) {
      const record = await pb.collection("integrations").getOne(integrationId);
      if (!ownsIntegration(record, userId)) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      const integration = mapIntegration(record);
      if (shouldResolveEndpoints) {
        const resolvedEndpoints = buildResolvedEndpoints(integration.config, integration.environment);
        return NextResponse.json({ integration, resolvedEndpoints });
      }

      return NextResponse.json({ integration });
    }

    const list = await pb.collection("integrations").getFullList({
      filter: `user="${userId}"`,
      sort: "-updated",
    });

    return NextResponse.json({ integrations: list.map(mapIntegration) });
  } catch (err: unknown) {
    return handleRouteError(err, "GET /api/v1/integrations");
  }
}

export async function POST(req: NextRequest) {
  try {
    const { pb, userId } = await authenticate(req);
    const body = await req.json().catch(() => ({}));

    const payload = {
      name: typeof body.name === "string" ? body.name : null,
      source: typeof body.source === "string" ? body.source : "manual",
      config: normalizeConfig(body.config),
      environment: encodeEnvironment(body.environment),
      user: userId,
    };

    const record = await pb.collection("integrations").create(payload);
    return NextResponse.json({ integration: mapIntegration(record) }, { status: 201 });
  } catch (err: unknown) {
    return handleRouteError(err, "POST /api/v1/integrations");
  }
}

export async function authenticate(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError();
  }

  const token = authHeader.split(" ")[1];
  const pb = getServerPB();
  pb.authStore.save(token, null);

  try {
    const authModel = await pb.collection("users").authRefresh();
    const userId = authModel?.record?.id;
    if (!userId) {
      throw new UnauthorizedError();
    }

    return { pb, userId };
  } catch (error: unknown) {
    if (error instanceof ClientResponseError && error.status === 401) {
      throw new UnauthorizedError();
    }
    throw error;
  }
}

export function handleRouteError(err: unknown, context: string) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  console.error(`Error in ${context}:`, err);
  const message = err instanceof ClientResponseError ? err.message : "Internal Server Error";
  return NextResponse.json({ error: message }, { status: 500 });
}

export function mapIntegration(record: any) {
  const config = normalizeConfig(record.config);
  const environment = decodeEnvironment(record.environment);

  return {
    id: record.id,
    name: typeof record.name === "string" ? record.name : null,
    source: typeof record.source === "string" ? record.source : null,
    userId: typeof record.user === "string" ? record.user : record.user?.id ?? null,
    config,
    environment,
    created: record.created,
    updated: record.updated,
  };
}

export function ownsIntegration(record: any, userId: string) {
  if (!record) return false;
  if (typeof record.user === "string") {
    return record.user === userId;
  }
  const expandedId = record.user?.id;
  return typeof expandedId === "string" ? expandedId === userId : false;
}

function normalizeConfig(value: unknown) {
  if (typeof value === "string") {
    const parsed = tryParseJson(value);
    if (isPlainObject(parsed)) {
      return parsed;
    }
    const decoded = tryDecodeBase64Json(value);
    if (isPlainObject(decoded)) {
      return decoded;
    }
    return {};
  }

  if (isPlainObject(value)) {
    return value;
  }

  return {};
}

export function encodeEnvironment(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  const payload = isPlainObject(value) ? value : value ?? {};
  return Buffer.from(JSON.stringify(payload)).toString("base64");
}

function decodeEnvironment(value: unknown) {
  const candidate = parseNullableJson(value);
  return toEnvMap(candidate);
}

function parseNullableJson(value: unknown) {
  if (value === undefined || value === null) {
    return null;
  }
  if (Array.isArray(value) || isPlainObject(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = tryParseJson(value);
    if (parsed !== null) {
      return parsed;
    }
    return tryDecodeBase64Json(value);
  }
  return null;
}

function tryParseJson(value: string) {
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
}

function tryDecodeBase64Json(value: string) {
  try {
    const decoded = Buffer.from(value, "base64").toString("utf-8");
    return tryParseJson(decoded);
  } catch (error) {
    return null;
  }
}

function toEnvMap(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {} as Record<string, string>;
  }

  const entries = raw as Record<string, unknown>;
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(entries)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string") {
      result[key] = value;
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      result[key] = value.toString();
      continue;
    }

    try {
      result[key] = JSON.stringify(value);
    } catch {
      result[key] = String(value);
    }
  }

  return result;
}

export function buildResolvedEndpoints(config: Record<string, unknown>, environment: Record<string, string>) {
  const envMap = buildEnvValueMap(config, environment);
  const endpoints = normalizeEndpoints(config);

  return endpoints.map((endpoint) => {
    const method = typeof endpoint.method === "string" ? endpoint.method : "GET";
    const headerSources: Record<string, unknown> = {
      ...(isPlainObject(endpoint.headers) ? (endpoint.headers as Record<string, unknown>) : {}),
      ...(isPlainObject(endpoint.custom_headers) ? endpoint.custom_headers : {}),
    };
    const resolvedHeaders = resolveValue(headerSources, envMap);
    const headers = isPlainObject(resolvedHeaders)
      ? Object.fromEntries(
          Object.entries(resolvedHeaders).map(([key, value]) => [key, value === undefined ? "" : String(value)])
        )
      : {};


    const resolvedAuthFromHeaders = extractAuthorizationHeader(headers);
    const interpolatedAuth = interpolateString(typeof endpoint.auth === "string" ? endpoint.auth : "", envMap);
    const finalResolvedAuth = interpolatedAuth || resolvedAuthFromHeaders || "";

    return {
      id: typeof endpoint.id === "string" ? endpoint.id : endpoint.name ?? null,
      name: typeof endpoint.name === "string" ? endpoint.name : null,
      description: typeof endpoint.description === "string" ? endpoint.description : null,
      method,
      url: typeof endpoint.url === "string" ? endpoint.url : "",
      auth: typeof endpoint.auth === "string" ? endpoint.auth : "",
      allow_insecure_ssl: endpoint.allow_insecure_ssl,
      timeout: endpoint.timeout,
      body: endpoint.body ?? null,
      custom_headers: endpoint.custom_headers ?? {},
      response_body_types: endpoint.response_body_types ?? {},
      response_mappings: endpoint.response_mappings ?? [],
      resolvedUrl: interpolateString(typeof endpoint.url === "string" ? endpoint.url : "", envMap),
      resolvedAuth: finalResolvedAuth,
      resolvedHeaders: headers,
      resolvedBody: resolveValue(endpoint.body ?? null, envMap),
    };
  });
}

function normalizeEndpoints(config: Record<string, unknown>) {
  const raw = (config?.configuration as Record<string, unknown>)?.endpoints;
  if (!raw) {
    return [] as Record<string, unknown>[];
  }

  if (Array.isArray(raw)) {
    return raw;
  }

  if (isPlainObject(raw)) {
    return Object.entries(raw).map(([key, value]) => ({ id: key, ...(isPlainObject(value) ? value : {}) }));
  }

  return [];
}

function buildEnvValueMap(config: Record<string, unknown>, storedEnv: Record<string, string>) {
  const defaults = getConfigEnvDefaults(config);
  return { ...defaults, ...storedEnv };
}

function getConfigEnvDefaults(config: Record<string, unknown>) {
  const envDefinition = (config.configuration as Record<string, unknown>)?.environment_variables;
  const defaults: Record<string, string> = {};

  if (Array.isArray(envDefinition)) {
    for (const item of envDefinition) {
      const key = typeof item?.key === "string" ? item.key : null;
      if (!key) continue;
      const fallback = item?.testValue ?? item?.test_value ?? item?.default;
      if (fallback === undefined || fallback === null) continue;
      defaults[key] = typeof fallback === "string" ? fallback : JSON.stringify(fallback);
    }
    return defaults;
  }

  if (isPlainObject(envDefinition)) {
    for (const [key, value] of Object.entries(envDefinition)) {
      const definition = value as Record<string, unknown>;
      const fallback = definition.test_value ?? definition.testValue ?? definition.default;
      if (fallback === undefined || fallback === null) continue;
      defaults[key] = typeof fallback === "string" ? fallback : JSON.stringify(fallback);
    }
  }

  return defaults;
}

function resolveValue(value: unknown, envMap: Record<string, string>): unknown {
  if (value === undefined || value === null) {
    return value;
  }
  if (typeof value === "string") {
    return interpolateString(value, envMap);
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveValue(item, envMap));
  }
  if (isPlainObject(value)) {
    const resolved: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      resolved[key] = resolveValue(item, envMap);
    }
    return resolved;
  }
  return value;
}

function interpolateString(template: string, envMap: Record<string, string>) {
  return template.replace(ENDPOINT_TOKEN_REGEX, (match, token) => {
    const order = [token, token.toUpperCase(), token.toLowerCase()];
    for (const candidate of order) {
      if (candidate in envMap) {
        return envMap[candidate];
      }
    }
    return match;
  });
}

function extractAuthorizationHeader(headers: Record<string, string>) {
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === "authorization") {
      return value;
    }
  }
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}