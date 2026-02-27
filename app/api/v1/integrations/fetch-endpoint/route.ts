import { Agent as UndiciAgent, fetch as undiciFetch } from "undici";
import config from "@/lib/config";
import { NextRequest, NextResponse } from "next/server";
import { authenticate, handleRouteError, mapIntegration, ownsIntegration, buildResolvedEndpoints, encodeEnvironment } from "@/app/api/v1/integrations/route";

const METHOD_WITHOUT_BODY = new Set(["GET", "HEAD"]);

export async function POST(req: NextRequest) {
  let rawTarget: string | null = null;
  try {
    console.log("allowInsecureCertsForIntegrationUrls", config.allowInsecureCertsForIntegrationUrls);
    const { pb, userId } = await authenticate(req);
    const body = await req.json().catch(() => ({}));
    rawTarget = typeof body.target === "string" ? body.target : null;
    if (!rawTarget) {
      return NextResponse.json({ error: "Missing target" }, { status: 400 });
    }

    const dotIndex = rawTarget.indexOf(".");
    if (dotIndex <= 0 || dotIndex === rawTarget.length - 1) {
      return NextResponse.json({ error: "Invalid target format" }, { status: 400 });
    }

    const integrationId = rawTarget.slice(0, dotIndex);
    const endpointKey = rawTarget.slice(dotIndex + 1);

    const record = await pb.collection("integrations").getOne(integrationId);
    if (!ownsIntegration(record, userId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const integration = mapIntegration(record);
    const resolvedEndpoints = buildResolvedEndpoints(integration.config, integration.environment);
    const endpoint = resolvedEndpoints.find((candidate) => candidate.id === endpointKey || candidate.name === endpointKey);

    if (!endpoint) {
      return NextResponse.json({ error: "Endpoint not found" }, { status: 404 });
    }

    const resolvedUrl = endpoint.resolvedUrl || endpoint.url;
    if (!resolvedUrl) {
      return NextResponse.json({ error: "Endpoint URL is empty" }, { status: 400 });
    }

    const method = (typeof endpoint.method === "string" ? endpoint.method : "GET").toUpperCase();
    const requestHeaders = new Headers(endpoint.resolvedHeaders ?? {});
    const allowBody = !METHOD_WITHOUT_BODY.has(method);

    let requestBody: string | null = null;
    if (allowBody && endpoint.resolvedBody !== null && endpoint.resolvedBody !== undefined) {
      requestBody = typeof endpoint.resolvedBody === "string" ? endpoint.resolvedBody : JSON.stringify(endpoint.resolvedBody);
      if (!requestHeaders.has("content-type")) {
        requestHeaders.set("content-type", "application/json");
      }
    }

    const dispatcher = config.allowInsecureCertsForIntegrationUrls
      ? new UndiciAgent({ connect: { rejectUnauthorized: false } })
      : undefined;



    const fetchOptions: RequestInit & { dispatcher?: UndiciAgent } = {
      method,
      headers: requestHeaders,
      body: requestBody,
      dispatcher,
    };
    const response = await undiciFetch(resolvedUrl, fetchOptions);
    if (!response.ok) {
      console.error("Integration endpoint returned error", {
        integrationId,
        endpointKey,
        method,
        url: resolvedUrl,
        status: response.status,
        statusText: response.statusText,
      });
    }

    const rawResponseBody = await response.text();
    let parsedResponseBody: unknown = null;
    if (rawResponseBody) {
      try {
        parsedResponseBody = JSON.parse(rawResponseBody);
      } catch {
        parsedResponseBody = null;
      }
    }

    const responseHeaders = Object.fromEntries(response.headers.entries());

    const endpointConfig = findEndpointConfig(integration.config, endpointKey ?? endpoint.name ?? endpoint.id ?? "");
    const responseDirective = endpointConfig?.response as Record<string, unknown> | undefined;
    const dataSetEnv = typeof responseDirective?.data_set_env === "string" ? responseDirective.data_set_env : null;
    const dataPath = typeof responseDirective?.data_path === "string" ? responseDirective.data_path : undefined;

    if (dataSetEnv && parsedResponseBody !== null) {
      const resolvedValue = extractValueFromPath(parsedResponseBody, dataPath);
      if (resolvedValue !== undefined && resolvedValue !== null) {
        const formattedValue = formatEnvValue(resolvedValue);
        if (integration.environment[dataSetEnv] !== formattedValue) {
          const updatedEnvironment = { ...integration.environment, [dataSetEnv]: formattedValue };
          await pb.collection("integrations").update(integrationId, {
            environment: encodeEnvironment(updatedEnvironment),
          });
          integration.environment = updatedEnvironment;
        }
      }
    }

    return NextResponse.json({
      integration: { id: integration.id, name: integration.name },
      endpoint: {
        id: endpoint.id,
        name: endpoint.name,
        description: endpoint.description,
        method,
        url: resolvedUrl,
      },
      request: {
        url: resolvedUrl,
        method,
        headers: Object.fromEntries(requestHeaders.entries()),
        body: requestBody,
      },
      response: {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        body: rawResponseBody,
        parsedBody: parsedResponseBody,
      },
    });
  } catch (err: unknown) {
    console.error("Fetch endpoint failed", {
      target: rawTarget,
      integrationId: rawTarget?.split(".")[0],
      endpointKey: rawTarget?.split(".")[1],
      error: err,
    });
    return handleRouteError(err, "POST /api/v1/integrations/fetch-endpoint");
  }
}

function findEndpointConfig(config: Record<string, unknown>, key: string) {
  if (!key) {
    return null;
  }

  const rawEndpoints = (config?.configuration as Record<string, unknown> | undefined)?.endpoints;
  if (!rawEndpoints) {
    return null;
  }

  const candidates: Record<string, unknown>[] = Array.isArray(rawEndpoints)
    ? rawEndpoints
    : volumeToEndpointList(rawEndpoints);

  for (const candidate of candidates) {
    const id = typeof candidate?.id === "string" ? candidate.id : null;
    const name = typeof candidate?.name === "string" ? candidate.name : null;
    if (id === key || name === key) {
      return candidate;
    }
  }

  return null;
}

function volumeToEndpointList(raw: unknown) {
  if (!raw || typeof raw !== "object") {
    return [] as Record<string, unknown>[];
  }
  if (Array.isArray(raw)) {
    return raw;
  }
  return Object.entries(raw).map(([entryKey, entryValue]) => {
    if (entryValue && typeof entryValue === "object" && !Array.isArray(entryValue)) {
      return { id: entryKey, ...(entryValue as Record<string, unknown>) };
    }
    return { id: entryKey };
  });
}

function extractValueFromPath(body: unknown, path?: string) {
  if (!path) {
    return body;
  }

  const segments = path.split(".").filter(Boolean);
  let current: unknown = body;

  for (const segment of segments) {
    if (current === undefined || current === null) {
      return undefined;
    }
    if (Array.isArray(current)) {
      const index = Number.parseInt(segment, 10);
      if (Number.isNaN(index)) {
        return undefined;
      }
      current = current[index];
      continue;
    }
    if (typeof current === "object") {
      current = (current as Record<string, unknown>)[segment];
      continue;
    }
    return undefined;
  }

  return current;
}

function formatEnvValue(value: unknown) {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value.toString();
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

