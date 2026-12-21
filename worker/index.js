const OSV_API_BASE = "https://api.osv.dev/v1";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function problemJson(status, title, detail, type = "about:blank") {
  return new Response(
    JSON.stringify({ type, title, status, detail }, null, 2),
    {
      status,
      headers: {
        "Content-Type": "application/problem+json",
        ...CORS_HEADERS,
      },
    }
  );
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}

function normalizeVuln(v) {
  return {
    id: v.id,
    summary: v.summary || "",
    severity: v.severity || [],
    affected_ranges: (v.affected || []).map((a) => ({
      package: a.package,
      ranges: a.ranges || [],
    })),
    references: (v.references || []).slice(0, 5),
    modified: v.modified || null,
  };
}

async function handleAudit(request, isBatchEndpoint = false) {
  let body;
  try {
    body = await request.json();
  } catch {
    return problemJson(400, "Invalid JSON", "Request body must be valid JSON.");
  }

  if (isBatchEndpoint || Array.isArray(body.queries)) {
    const queries = body.queries;
    if (!Array.isArray(queries) || queries.length === 0 || queries.length > 100) {
      return problemJson(
        400,
        "Invalid Batch Query",
        "`queries` must be a non-empty array of up to 100 OSV query objects."
      );
    }

    const upstreamResp = await fetch(`${OSV_API_BASE}/querybatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queries }),
    });

    if (!upstreamResp.ok) {
      return problemJson(
        502,
        "Upstream OSV Error",
        `OSV API returned status ${upstreamResp.status}.`
      );
    }

    const data = await upstreamResp.json();
    const results = (data.results || []).map((r, idx) => ({
      query: queries[idx],
      vulns: (r.vulns || []).map((v) => ({ id: v.id, modified: v.modified || null })),
    }));
    return jsonResponse({ ok: true, count: results.length, results });
  }

  if (!body.package || !body.package.name || !body.package.ecosystem) {
    return problemJson(
      400,
      "Invalid Query",
      "Provide `package: { name, ecosystem }` (and optional `version`) or `queries: [...]`."
    );
  }

  const upstreamResp = await fetch(`${OSV_API_BASE}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      package: body.package,
      ...(body.version ? { version: body.version } : {}),
    }),
  });

  if (!upstreamResp.ok) {
    return problemJson(
      502,
      "Upstream OSV Error",
      `OSV API returned status ${upstreamResp.status}.`
    );
  }

  const data = await upstreamResp.json();
  const vulns = (data.vulns || []).map(normalizeVuln);
  return jsonResponse({
    ok: true,
    package: body.package,
    version: body.version || null,
    vuln_count: vulns.length,
    vulns,
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({
        ok: true,
        service: "osv-audit-worker",
        upstream: OSV_API_BASE,
        endpoints: ["/health", "/v1/audit", "/v1/audit/batch"],
      });
    }

    if (request.method === "POST" && url.pathname === "/v1/audit") {
      return handleAudit(request, false);
    }

    if (request.method === "POST" && url.pathname === "/v1/audit/batch") {
      return handleAudit(request, true);
    }

    return problemJson(404, "Not Found", `No route for ${request.method} ${url.pathname}`);
  },
};
