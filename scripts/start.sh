#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "${MCP_POSTGRES_URL:-${DATABASE_URL:-}}" ]]; then
  echo "Set MCP_POSTGRES_URL or DATABASE_URL before starting." >&2
  exit 1
fi

URL="${MCP_POSTGRES_URL:-$DATABASE_URL}"
MODE="${MCP_TRANSPORT:-stdio}"

if [[ -f "$ROOT/dist/index.js" ]]; then
  if [[ "$MODE" == "http" ]]; then
    exec node "$ROOT/dist/index.js" http
  fi
  exec node "$ROOT/dist/index.js" "$URL"
fi

echo "Build required: npm run build" >&2
exit 1
