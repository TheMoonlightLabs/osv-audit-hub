# OSV Audit Cloudflare Worker

Live endpoint: `https://an-kai-osv-audit.moonlightlabs.workers.dev`

## Endpoints
- `GET /health` — Service health and supported routes
- `POST /v1/audit` — Single package query (`{ package: { name, ecosystem }, version? }`) or batch (`{ queries: [...] }`)
- `POST /v1/audit/batch` — Batch OSV query (`{ queries: [...] }`)

Errors follow RFC 7807 (`application/problem+json`).
