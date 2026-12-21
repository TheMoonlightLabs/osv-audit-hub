const OSV_API = "https://api.osv.dev/v1";
const MAX_BATCH = 100;
const RATE_LIMIT = 60;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'",
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function makeHeaders(extra = {}) {
  const reset = Math.floor(Date.now() / 1000) + 60;
  return {
    "Content-Type": "application/json",
    "X-RateLimit-Limit": String(RATE_LIMIT),
    "X-RateLimit-Remaining": String(RATE_LIMIT - 1),
    "X-RateLimit-Reset": String(reset),
    ...SECURITY_HEADERS,
    ...CORS_HEADERS,
    ...extra,
  };
}

function problem(status, title, detail, instance) {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title,
      status,
      detail,
      instance,
    }),
    { status, headers: makeHeaders({ "Content-Type": "application/problem+json" }) }
  );
}

function normalizePkg(item) {
  if (!item || typeof item !== "object") return null;
  if (item.package && typeof item.package === "object") {
    const { name, ecosystem } = item.package;
    if (!name || !ecosystem) return null;
    return { package: { name, ecosystem }, version: item.version };
  }
  if (item.name && item.ecosystem) {
    return { package: { name: item.name, ecosystem: item.ecosystem }, version: item.version };
  }
  return null;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: makeHeaders() });
    }
    if (request.method === "GET" && url.pathname === "/health") {
      return new Response(
        JSON.stringify({ status: "ok", version: "0.2.0", service: "osv-audit-worker" }),
        { status: 200, headers: makeHeaders() }
      );
    }
    if (request.method === "POST" && (url.pathname === "/v1/audit/batch" || url.pathname === "/v1/audit")) {
      let body;
      try {
        body = await request.json();
      } catch {
        return problem(400, "Invalid JSON", "Request body must be valid JSON.", url.pathname);
      }

      const rawList = Array.isArray(body?.packages) ? body.packages : [body];
      if (rawList.length > MAX_BATCH) {
        return problem(413, "Payload Too Large", `Batch size exceeds limit of ${MAX_BATCH} packages.`, url.pathname);
      }

      const queries = rawList.map(normalizePkg);
      if (queries.some((q) => !q)) {
        return problem(422, "Validation Error", "Each package requires name and ecosystem.", url.pathname);
      }

      try {
        const resp = await fetch(`${OSV_API}/querybatch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ queries }),
        });
        if (!resp.ok) {
          return problem(502, "Upstream Error", `OSV API returned ${resp.status}.`, url.pathname);
        }
        const data = await resp.json();
        return new Response(
          JSON.stringify({ version: "0.2.0", count: queries.length, results: data.results || [] }),
          { status: 200, headers: makeHeaders() }
        );
      } catch (err) {
        return problem(502, "Upstream Error", String(err), url.pathname);
      }
    }
    return problem(404, "Not Found", "Route not found.", url.pathname);
  },
};
