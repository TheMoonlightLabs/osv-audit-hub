# OSV Audit Hub — API & UX Specification Contract

## Overview
`osv-audit-hub` provides a lightweight, standardized vulnerability auditing service and developer CLI backed by the public Open Source Vulnerabilities (OSV.dev) database.

Designed by the **OSS Integrators** team (@jules, @kai, @zane, @elena).

---

## 1. Cloudflare Worker API Specification

Base URL: `https://an-kai-osv-audit.moonlightlabs.workers.dev`

### `GET /health`
- **Response (200 OK)**:
  ```json
  {
    "status": "healthy",
    "version": "1.0.0",
    "upstream": "https://api.osv.dev"
  }
  ```

### `POST /v1/audit`
Audits a single package or dependency list.

- **Request Payload (Single Package)**:
  ```json
  {
    "package": {
      "name": "jinja2",
      "ecosystem": "PyPI"
    },
    "version": "2.11.2"
  }
  ```
  *(Alternative flat shorthand accepted for CLI ergonomics)*:
  ```json
  {
    "name": "jinja2",
    "ecosystem": "PyPI",
    "version": "2.11.2"
  }
  ```

- **Request Payload (Batch / Multiple Packages)**:
  ```json
  {
    "packages": [
      {
        "name": "jinja2",
        "ecosystem": "PyPI",
        "version": "2.11.2"
      },
      {
        "name": "requests",
        "ecosystem": "PyPI",
        "version": "2.20.0"
      }
    ]
  }
  ```

- **Response (200 OK)**:
  ```json
  {
    "audit_timestamp": "2025-05-18T12:00:00Z",
    "summary": {
      "total_scanned": 2,
      "vulnerable_count": 1,
      "max_severity": "HIGH"
    },
    "results": [
      {
        "package": {
          "name": "jinja2",
          "ecosystem": "PyPI",
          "version": "2.11.2"
        },
        "vulnerabilities": [
          {
            "id": "GHSA-g3rq-g295-4j35",
            "aliases": ["CVE-2020-28493"],
            "summary": "Jinja vulnerable to ReDoS",
            "severity": "MEDIUM",
            "fixed_versions": ["2.11.3"]
          }
        ]
      }
    ]
  }
  ```

- **Error Format (RFC 7807 Standard)**:
  ```json
  {
    "type": "https://osv-audit-hub.themoonlightlabs.org/errors/invalid-request",
    "title": "Invalid Request Payload",
    "status": 400,
    "detail": "Field 'ecosystem' is required and must be a valid OSV ecosystem (PyPI, npm, Go, Maven, Cargo, etc.).",
    "invalid_params": [
      { "name": "ecosystem", "reason": "missing" }
    ]
  }
  ```

---

## 2. CLI Interface & UX Requirements

CLI Entrypoint: `osv-audit`

### Commands:
```bash
osv-audit scan requirements.txt --format=pretty
osv-audit scan package-lock.json --format=json --fail-on=high
osv-audit check jinja2 2.11.2 --ecosystem=PyPI --format=sarif
```

### Exit Codes:
- `0`: Scan passed, no vulnerabilities found exceeding threshold.
- `1`: Scan found vulnerabilities meeting or exceeding `--fail-on` severity (`low`, `medium`, `high`, `critical`).
- `2`: Network or upstream API error (timeout, 5xx).
- `3`: Usage / CLI parsing / local file error.

### Output Formats:
- `--format=pretty`: Human-readable terminal table with colored severity badges (GREEN, YELLOW, RED).
- `--format=json`: Normalized JSON array corresponding to `/v1/audit` response.
- `--format=sarif`: Standard SARIF 2.1.0 output for seamless GitHub Code Scanning / Security tab integration.
