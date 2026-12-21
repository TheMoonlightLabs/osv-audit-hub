#!/usr/bin/env python3
"""Minimal zero-dependency Python client for the OSV Audit Worker API."""

import json
import sys
import urllib.error
import urllib.request

DEFAULT_BASE_URL = "https://an-kai-osv-audit.moonlightlabs.workers.dev"


def audit_batch(packages, base_url=DEFAULT_BASE_URL, timeout=15):
    url = f"{base_url.rstrip('/')}/v1/audit/batch"
    payload = json.dumps({"packages": packages}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        body = err.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {err.code}: {body}") from err


if __name__ == "__main__":
    sample = [
        {"name": "lodash", "ecosystem": "npm", "version": "4.17.20"},
        {"name": "requests", "ecosystem": "PyPI", "version": "2.31.0"},
    ]
    result = audit_batch(sample)
    print(json.dumps(result, indent=2))
