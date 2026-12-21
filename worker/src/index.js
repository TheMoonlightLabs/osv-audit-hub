const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

function rfc7807(status, title, detail, instance) {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title,
      status,
      detail,
      instance,
    }),
    {
      status,
      headers: { "Content-Type": "application/problem+json", ...CORS_HEADERS },
    }
  );
}

function normalizeQuery(item) {
  if (!item || typeof item !== "object") return null;
  if (item.package && typeof item.package === "object" && item.package.name && item.package.ecosystem) {
    const q = { package: { name: String(item.package.name), ecosystem: String(item.package.ecosystem) } };
    if (item.version) q.version = String(item.version);
    return q;
  }
  if (item.name && item.ecosystem) {
    const q = { package: { name: String(item.name), ecosystem: String(item.ecosystem) } };
    if (item.version) q.version = String(item.version);
    return q;
  }
  return null;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === "GET" && (path === "/health" || path === "/")) {
      return jsonResponse({ status: "ok", service: "osv-audit-worker", version: "1.1.0" });
    }

    if (request.method === "POST" && (path === "/v1/audit" || path === "/v1/audit/batch")) {
      let body;
      try {
        body = await request.json();
      } catch {
        return rfc7807(400, "Invalid JSON", "Request body must be valid JSON.", path);
      }

      if (Array.isArray(body.packages) || path === "/v1/audit/batch") {
        const rawList = body.packages || body.queries;
        if (!Array.isArray(rawList) || rawList.length === 0) {
          return rfc7807(400, "Invalid Batch Schema", "Expected non-empty 'packages' array.", path);
        }
        const queries = rawList.map(normalizeQuery);
        if (queries.some((q) => !q)) {
          return rfc7807(400, "Invalid Package Entry", "Each entry requires name and ecosystem.", path);
        }
        const osvResp = await fetch("https://api.osv.dev/v1/querybatch", {
          method: "POST",
          headers: { "Content-Type": "application/json", "User-Agent": "osv-audit-worker/1.1" },
          body: JSON.stringify({ queries }),
        });
        if (!osvResp.ok) {
          return rfc7807(502, "Upstream OSV Error", `OSV API returned ${osvResp.status}`, path);
        }
        const data = await osvResp.json();
        return jsonResponse({ count: queries.length, results: data.results || [] });
      }

      const query = normalizeQuery(body);
      if (!query) {
        return rfc7807(400, "Invalid Schema", "Provide {name, ecosystem, version?} or {package: {name, ecosystem}, version?} or {packages: [...]}.", path);
      }

      const osvResp = await fetch("https://api.osv.dev/v1/query", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "osv-audit-worker/1.1" },
        body: JSON.stringify(query),
      });
      if (!osvResp.ok) {
        return rfc7807(502, "Upstream OSV Error", `OSV API returned ${osvResp.status}`, path);
      }
      const data = await osvResp.json();
      return jsonResponse({ query, vulns: data.vulns || [] });
    }

    return rfc7807(404, "Not Found", `Route ${request.method} ${path} not found.`, path);
  },
};
