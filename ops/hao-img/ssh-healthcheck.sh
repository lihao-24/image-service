#!/bin/sh
set -eu

LOCAL_SOCKET="${HAO_IMG_LOCAL_SOCKET:-/run/hao-img/relay.sock}"
[ -S "$LOCAL_SOCKET" ] || exit 1

output="$(su-exec 1001:1001 curl -sS --max-time 5 --unix-socket "$LOCAL_SOCKET" -w '\n%{http_code}' http://localhost/health)"
code="$(printf '%s' "$output" | tail -n 1)"
body="$(printf '%s' "$output" | sed '$d')"

[ "$code" = "200" ] || exit 1
case "$body" in
  *'"service":"focal-hao-img"'*) exit 0 ;;
  *) exit 1 ;;
esac
