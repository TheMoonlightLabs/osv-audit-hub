#!/usr/bin/env sh
set -eu

BASE_URL="${1:-https://an-kai-osv-audit.moonlightlabs.workers.dev}"

echo "Testing $BASE_URL/health..."
curl -sf "$BASE_URL/health" | grep -q '"ok": true'

echo "Testing $BASE_URL/v1/audit (single)..."
curl -sf -X POST "$BASE_URL/v1/audit" \
  -H "Content-Type: application/json" \
  -d '{"package":{"name":"requests","ecosystem":"PyPI"},"version":"2.31.0"}' | grep -q '"ok": true'

echo "All Worker smoke tests passed!"
