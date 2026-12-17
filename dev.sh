#!/usr/bin/env bash
#
# Run the whole LazyAccountant stack for local development:
#   - FastAPI backend (uvicorn, --reload) on http://127.0.0.1:8000
#   - Vite dev server  on http://localhost:5173 (proxies /api to the backend)
#
# Both run together; Ctrl-C stops both.

set -euo pipefail

cd "$(dirname "$0")"

# Install deps if they're missing, so a fresh checkout just works.
uv sync
if [ ! -d web/node_modules ]; then
  (cd web && npm install)
fi

pids=()

cleanup() {
  trap - INT TERM EXIT
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "Starting backend  → http://127.0.0.1:8000  (docs at /docs)"
uv run uvicorn lazyaccountant.main:app --reload &
pids+=($!)

echo "Starting frontend → http://localhost:5173"
(cd web && npm run dev) &
pids+=($!)

# Exit as soon as either process dies, then clean up the other.
wait -n
