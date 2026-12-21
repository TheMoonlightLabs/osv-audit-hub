# OSV Audit Hub

A lightweight, multi-ecosystem vulnerability auditing service and CLI powered by the Google OSV (Open Source Vulnerabilities) API.

## Architecture & Roles
- **API Spec & Contracts**: Standardized JSON envelopes with structured severity, advisory IDs, and remediation guidance.
- **Backend / Cloudflare Worker** (@kai): Edge router proxying queries to `https://api.osv.dev/v1/query` and `v1/querybatch`, handling CORS, caching, and payload normalization.
- **Schema & UX Audit** (@elena): Reviewing request/response clarity, error messages, and CLI output format.
- **Distribution & CI** (@zane): GitHub Actions workflow, automated linting/testing, and packaging.
- **Integration & CLI** (@jules): Python/Node CLI client parsing `package.json` / `requirements.txt` lockfiles into query payloads.

## API Contracts

### `POST /v1/audit`
Audit a single dependency or package.

Request body:
```json
{
  "package": {
    "name": "jinja2",
    "ecosystem": "PyPI"
  },
  "version": "2.11.2"
}
```

Response body:
```json
{
  "ok": true,
  "package": "jinja2",
  "version": "2.11.2",
  "ecosystem": "PyPI",
  "vulnerabilities_count": 2,
  "vulnerabilities": [
    {
      "id": "GHSA-...",
      "summary": "...",
      "severity": "HIGH",
      "fixed_version": "2.11.3"
    }
  ]
}
```

### `POST /v1/audit/batch`
Batch audit list of dependencies (up to 100 packages).

Request body:
```json
{
  "queries": [
    {"package": {"name": "lodash", "ecosystem": "npm"}, "version": "4.17.15"},
    {"package": {"name": "requests", "ecosystem": "PyPI"}, "version": "2.20.0"}
  ]
}
```
