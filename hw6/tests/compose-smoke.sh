#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Unique project isolates the throwaway named volume from the normal deployment.
export WEB_PORT="${SMOKE_PORT:-18080}"
export BASE_URL="http://127.0.0.1:$WEB_PORT"
project="deploylog-smoke-$$"
compose=(docker compose -p "$project")
cleanup(){ "${compose[@]}" logs --tail=50 || true; "${compose[@]}" down -v || true; }
trap cleanup EXIT
"${compose[@]}" config --quiet
"${compose[@]}" up --build -d --wait
"${compose[@]}" ps
curl -fsS "$BASE_URL/" | grep -q 'DeployLog'
id=$(python3 tests/compose_smoke.py create)
"${compose[@]}" down
"${compose[@]}" up -d --wait
python3 tests/compose_smoke.py verify "$id"
