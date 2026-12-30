#!/usr/bin/env bash
set -euo pipefail
umask 077
test -x out/hudger-clay && test -x out/hudger-clay-server && test -s dist/index.html || {
  echo 'Build the kit first: bun run build' >&2
  exit 1
}
caddy validate --config clay/workshop/Caddyfile
out/hudger-clay-server &
api=$!
proxy=
stop() {
  kill "$api" ${proxy:+"$proxy"} 2>/dev/null || true
  wait || true
}
trap stop EXIT
trap 'exit 0' TERM INT
caddy run --config clay/workshop/Caddyfile &
proxy=$!
wait -n "$api" "$proxy"
