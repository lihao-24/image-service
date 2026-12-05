#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="$REPO_ROOT/compose/prod/image-service.prod.compose.yml"
ENV_FILE="${ENV_FILE:-$REPO_ROOT/.env.production}"
RELEASES_DIR="${FOCAL_RELEASES_DIR:-$HOME/.local/state/focal-releases}"
REMOTE_HOST="${HAO_IMG_ADMIN_SSH_TARGET:-chunkserve}"
REMOTE_RELAY_DIR="/opt/gpt-stack/focal-relay"
LOCAL_HEALTH_URL="http://127.0.0.1:3010/health"

usage() {
  cat <<'EOF'
Usage: ops/hao-img/manage.sh <command> [options]

Commands:
  status [--env-file PATH] [--remote SSH_HOST] [--skip-remote]
      Verify local Compose containers, local/public /health, UID 1001 relay socket,
      remote chunkserve containers/wg0/SHA-256 parity, and legacy LaunchAgent/3412 cleanup.

  deploy [--env-file PATH] [--remote SSH_HOST] [--no-build] [--sync-relay] [--skip-remote]
      Build and update image-service (and hao-img-ssh when hao-img-relay profile is enabled),
      optionally sync remote relay.py/compose.yaml with --sync-relay, then run status.

  rollback [--list | <snapshot-name-or-path>] [--env-file PATH] [--remote SSH_HOST] [--skip-remote]
      List snapshots in ~/.local/state/focal-releases/ or run <snapshot>/rollback.sh
      and re-verify with status.
EOF
}

read_env_value() {
  local key="$1"
  local file="$2"
  [ -f "$file" ] || return 0
  python3 - "$file" "$key" <<'PY'
import sys
path, target = sys.argv[1], sys.argv[2]
val = ""
with open(path, "r", encoding="utf-8") as fh:
    for raw in fh:
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        if k.strip() != target:
            continue
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in ("'", '"'):
            v = v[1:-1]
        val = v
print(val)
PY
}

relay_enabled() {
  local profiles="$1"
  local sock="$2"
  if [[ ",$profiles," == *",hao-img-relay,"* ]] || [ -n "$sock" ]; then
    return 0
  fi
  return 1
}

compose_cmd() {
  local profiles="$1"
  shift
  local args=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")
  if [[ ",$profiles," == *",hao-img-relay,"* ]]; then
    args+=(--profile hao-img-relay)
  fi
  "${args[@]}" "$@"
}

check_health_url() {
  local label="$1"
  local url="$2"
  local expect_remote="$3"
  local timeout_sec="$4"
  local out code body

  if ! out="$(curl -sS --max-time "$timeout_sec" -w '\n%{http_code}' "$url" 2>&1)"; then
    printf '[FAIL] %s (%s): curl error: %s\n' "$label" "$url" "$out"
    return 1
  fi
  code="$(printf '%s' "$out" | tail -n 1)"
  body="$(printf '%s' "$out" | sed '$d')"

  if [ "$code" != "200" ]; then
    printf '[FAIL] %s (%s): HTTP %s body=%s\n' "$label" "$url" "$code" "$body"
    return 1
  fi

  local verify_out
  if ! verify_out="$(python3 - "$body" "$expect_remote" <<'PY'
import json, sys
body = sys.argv[1]
expect_remote = sys.argv[2] == "1"
try:
    data = json.loads(body)
except Exception as exc:
    print(f"invalid JSON: {exc}")
    sys.exit(1)
if data.get("status") != "ok":
    print(f"unexpected status={data.get('status')!r}")
    sys.exit(1)
delivery = data.get("hao_img_delivery")
if expect_remote and delivery != "remote-enabled":
    print(f"expected hao_img_delivery='remote-enabled', got {delivery!r}")
    sys.exit(1)
print(f"status={data.get('status')} hao_img_delivery={delivery or 'disabled'}")
PY
  )"; then
    printf '[FAIL] %s (%s): %s\n' "$label" "$url" "$verify_out"
    return 1
  fi

  printf '[PASS] %s (%s): HTTP 200 (%s)\n' "$label" "$url" "$verify_out"
  return 0
}

cmd_status() {
  local skip_remote=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --env-file) ENV_FILE="$2"; shift 2 ;;
      --remote) REMOTE_HOST="$2"; shift 2 ;;
      --skip-remote) skip_remote=1; shift ;;
      -h|--help) usage; exit 0 ;;
      *) echo "Unknown status option: $1" >&2; usage; exit 2 ;;
    esac
  done

  local failures=0
  local profiles="" relay_sock="" app_url="https://image.lihao66.top"
  local ssh_container="hao-img-ssh"
  local expect_remote=0

  if [ -f "$ENV_FILE" ]; then
    profiles="$(read_env_value COMPOSE_PROFILES "$ENV_FILE")"
    relay_sock="$(read_env_value HAO_IMG_RELAY_SOCKET "$ENV_FILE")"
    local env_app_url
    env_app_url="$(read_env_value NEXT_PUBLIC_APP_URL "$ENV_FILE")"
    [ -n "$env_app_url" ] && app_url="${env_app_url%/}"
    local env_ssh_container
    env_ssh_container="$(read_env_value HAO_IMG_SSH_CONTAINER_NAME "$ENV_FILE")"
    [ -n "$env_ssh_container" ] && ssh_container="$env_ssh_container"
  else
    printf '[FAIL] Environment file missing: %s\n' "$ENV_FILE"
    failures=$((failures + 1))
  fi

  if relay_enabled "$profiles" "$relay_sock"; then
    expect_remote=1
  fi

  echo "=== 1. Local Compose Containers ==="
  local check_containers=(image-service)
  if [ "$expect_remote" -eq 1 ]; then
    check_containers+=("$ssh_container")
  fi

  for cname in "${check_containers[@]}"; do
    local inspect_out
    if ! inspect_out="$(docker inspect "$cname" --format '{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}|{{.Config.Image}}' 2>/dev/null)"; then
      printf '[FAIL] container %s: not found\n' "$cname"
      failures=$((failures + 1))
      continue
    fi
    IFS='|' read -r c_status c_health c_image <<< "$inspect_out"
    if [ "$c_status" = "running" ] && [ "$c_health" = "healthy" ]; then
      printf '[PASS] container %s: status=%s health=%s image=%s\n' "$cname" "$c_status" "$c_health" "$c_image"
    else
      printf '[FAIL] container %s: status=%s health=%s image=%s\n' "$cname" "$c_status" "$c_health" "$c_image"
      failures=$((failures + 1))
    fi
  done

  echo "=== 2. Local & Public Health Endpoints ==="
  check_health_url "Local health" "$LOCAL_HEALTH_URL" "$expect_remote" 8 || failures=$((failures + 1))
  check_health_url "Public health" "${app_url}/health" "$expect_remote" 15 || failures=$((failures + 1))

  echo "=== 3. UID 1001 Relay Socket Check ==="
  if [ "$expect_remote" -eq 1 ]; then
    local sock_out
    if sock_out="$(docker exec --user 1001 image-service node -e '
const http = require("node:http");
const sock = process.env.HAO_IMG_RELAY_SOCKET || "/run/hao-img/relay.sock";
const req = http.get({ socketPath: sock, path: "/health", signal: AbortSignal.timeout(8000) }, async (res) => {
  let body = "";
  for await (const chunk of res) body += chunk;
  let parsed = null;
  try { parsed = JSON.parse(body); } catch {}
  console.log(JSON.stringify({ statusCode: res.statusCode, body: parsed ?? body }));
  process.exit(res.statusCode === 200 && parsed && parsed.service === "focal-hao-img" ? 0 : 1);
});
req.on("error", (err) => {
  console.error(err.message);
  process.exit(1);
});
' 2>&1)"; then
      printf '[PASS] image-service UID 1001 -> %s: %s\n' "${relay_sock:-/run/hao-img/relay.sock}" "$sock_out"
    else
      printf '[FAIL] image-service UID 1001 -> %s: %s\n' "${relay_sock:-/run/hao-img/relay.sock}" "$sock_out"
      failures=$((failures + 1))
    fi

    local perm_out
    if perm_out="$(docker exec "$ssh_container" sh -c 'stat -c "%a %u:%g %n" /run/hao-img /run/hao-img/relay.sock' 2>&1)"; then
      local dir_line sock_line
      dir_line="$(printf '%s\n' "$perm_out" | sed -n '1p')"
      sock_line="$(printf '%s\n' "$perm_out" | sed -n '2p')"
      if [ "$dir_line" = "700 1001:1001 /run/hao-img" ] && [ "$sock_line" = "600 1001:1001 /run/hao-img/relay.sock" ]; then
        printf '[PASS] socket permissions: %s ; %s\n' "$dir_line" "$sock_line"
      else
        printf '[FAIL] socket permissions unexpected: %s ; %s\n' "$dir_line" "$sock_line"
        failures=$((failures + 1))
      fi
    else
      printf '[FAIL] could not inspect socket permissions in %s: %s\n' "$ssh_container" "$perm_out"
      failures=$((failures + 1))
    fi
  else
    printf '[SKIP] hao-img-relay profile not enabled in %s\n' "$ENV_FILE"
  fi

  echo "=== 4. Remote Dutch VPS ($REMOTE_HOST) Check ==="
  if [ "$skip_remote" -eq 1 ]; then
    echo "[SKIP] Remote check skipped by --skip-remote"
  elif [ "$expect_remote" -ne 1 ]; then
    echo "[SKIP] Remote check skipped (hao-img-relay profile not enabled)"
  else
    local local_relay_sha local_compose_sha
    local_relay_sha="$(shasum -a 256 "$REPO_ROOT/ops/hao-img/relay.py" | awk '{print $1}')"
    local_compose_sha="$(shasum -a 256 "$REPO_ROOT/ops/hao-img/compose.yaml" | awk '{print $1}')"

    local remote_out
    if ! remote_out="$(ssh -o BatchMode=yes -o ConnectTimeout=10 "$REMOTE_HOST" "
set -eu
echo '---CONTAINERS---'
sudo -n docker inspect focal-hao-img magpie cc-egress --format '{{.Name}}|{{.State.Status}}|{{.Id}}|{{.HostConfig.NetworkMode}}'
echo '---WG0---'
sudo -n docker exec cc-egress ip -brief link show wg0
echo '---SHA256---'
sha256sum '$REMOTE_RELAY_DIR/relay.py' '$REMOTE_RELAY_DIR/compose.yaml'
" 2>&1)"; then
      printf '[FAIL] Remote SSH check (%s) failed: %s\n' "$REMOTE_HOST" "$remote_out"
      failures=$((failures + 1))
    else
      local py_out
      if py_out="$(python3 - "$remote_out" "$local_relay_sha" "$local_compose_sha" <<'PY'
import sys

raw, local_relay_sha, local_compose_sha = sys.argv[1], sys.argv[2], sys.argv[3]
sections = {}
current = None
for line in raw.splitlines():
    s = line.strip()
    if s in ("---CONTAINERS---", "---WG0---", "---SHA256---"):
        current = s
        sections[current] = []
    elif current and s:
        sections[current].append(s)

errors = []
containers = {}
for line in sections.get("---CONTAINERS---", []):
    parts = line.split("|")
    if len(parts) == 4:
        name, status, cid, netmode = parts
        containers[name.lstrip("/")] = (status, cid, netmode)

for name in ("focal-hao-img", "magpie", "cc-egress"):
    if name not in containers:
        errors.append(f"missing container {name}")
    elif containers[name][0] != "running":
        errors.append(f"{name} status={containers[name][0]}")

if "cc-egress" in containers:
    egress_id = containers["cc-egress"][1]
    expected_net = f"container:{egress_id}"
    for name in ("focal-hao-img", "magpie"):
        if name in containers and containers[name][2] != expected_net:
            errors.append(f"{name} networkMode={containers[name][2]} != {expected_net}")

wg_lines = sections.get("---WG0---", [])
wg_summary = " ".join(wg_lines)
if "wg0" not in wg_summary or "UP" not in wg_summary:
    errors.append(f"wg0 not UP: {wg_summary!r}")

remote_shas = {}
for line in sections.get("---SHA256---", []):
    parts = line.split()
    if len(parts) >= 2:
        remote_shas[parts[1].rsplit("/", 1)[-1]] = parts[0]

if remote_shas.get("relay.py") != local_relay_sha:
    errors.append(f"relay.py sha256 mismatch: local={local_relay_sha[:12]} remote={remote_shas.get('relay.py', 'missing')[:12]}")
if remote_shas.get("compose.yaml") != local_compose_sha:
    errors.append(f"compose.yaml sha256 mismatch: local={local_compose_sha[:12]} remote={remote_shas.get('compose.yaml', 'missing')[:12]}")

if errors:
    for e in errors:
        print(f"[FAIL] remote: {e}")
    sys.exit(1)

print(f"[PASS] remote containers: focal-hao-img & magpie running on cc-egress ({containers['cc-egress'][1][:12]})")
print(f"[PASS] remote wg0: {wg_summary}")
print(f"[PASS] remote SHA-256 parity: relay.py={local_relay_sha[:12]} compose.yaml={local_compose_sha[:12]}")
PY
      )"; then
        printf '%s\n' "$py_out"
      else
        printf '%s\n' "$py_out"
        failures=$((failures + 1))
      fi
    fi
  fi

  echo "=== 5. Legacy LaunchAgent / Port 3412 / Socket Container Cleanup ==="
  local gui="gui/$(id -u)"
  local legacy_ok=1
  for job in top.lihao66.focal-hao-img-tunnel top.lihao66.focal-hao-img-docker; do
    if [ -e "$HOME/Library/LaunchAgents/${job}.plist" ]; then
      printf '[FAIL] legacy plist still exists: %s\n' "$HOME/Library/LaunchAgents/${job}.plist"
      legacy_ok=0
      failures=$((failures + 1))
    fi
    if launchctl print "$gui/$job" >/dev/null 2>&1; then
      printf '[FAIL] legacy LaunchAgent still loaded: %s\n' "$gui/$job"
      legacy_ok=0
      failures=$((failures + 1))
    fi
  done

  local port3412
  port3412="$(lsof -nP -iTCP:3412 -sTCP:LISTEN 2>/dev/null || true)"
  if [ -n "$port3412" ]; then
    printf '[FAIL] legacy port 3412 still listening:\n%s\n' "$port3412"
    legacy_ok=0
    failures=$((failures + 1))
  fi

  if docker inspect prod-hao-img-socket-1 >/dev/null 2>&1; then
    printf '[FAIL] legacy container prod-hao-img-socket-1 still exists\n'
    legacy_ok=0
    failures=$((failures + 1))
  fi

  if [ "$legacy_ok" -eq 1 ]; then
    echo "[PASS] Legacy LaunchAgents, 127.0.0.1:3412 listener, and prod-hao-img-socket-1 are all absent"
  fi

  echo "=== Summary ==="
  if [ "$failures" -eq 0 ]; then
    echo "ALL REQUIRED CHECKS PASSED"
    return 0
  else
    echo "FAILED CHECKS: $failures"
    return 1
  fi
}

cmd_deploy() {
  local no_build=0
  local sync_relay=0
  local skip_remote=0

  while [ $# -gt 0 ]; do
    case "$1" in
      --env-file) ENV_FILE="$2"; shift 2 ;;
      --remote) REMOTE_HOST="$2"; shift 2 ;;
      --no-build) no_build=1; shift ;;
      --sync-relay) sync_relay=1; shift ;;
      --skip-remote) skip_remote=1; shift ;;
      -h|--help) usage; exit 0 ;;
      *) echo "Unknown deploy option: $1" >&2; usage; exit 2 ;;
    esac
  done

  if [ ! -f "$ENV_FILE" ]; then
    echo "Error: environment file not found: $ENV_FILE" >&2
    exit 1
  fi

  local profiles relay_sock ssh_host ssh_state_dir
  profiles="$(read_env_value COMPOSE_PROFILES "$ENV_FILE")"
  relay_sock="$(read_env_value HAO_IMG_RELAY_SOCKET "$ENV_FILE")"
  ssh_host="$(read_env_value HAO_IMG_SSH_HOST "$ENV_FILE")"
  ssh_state_dir="$(read_env_value HAO_IMG_SSH_STATE_DIR "$ENV_FILE")"
  [ -z "$ssh_state_dir" ] && ssh_state_dir="$HOME/.local/state/focal-hao-img-ssh"

  local services=(image-service)
  if relay_enabled "$profiles" "$relay_sock"; then
    if [ -z "$ssh_host" ]; then
      echo "Error: HAO_IMG_SSH_HOST must be set in $ENV_FILE when hao-img-relay profile is enabled" >&2
      exit 1
    fi
    if [ ! -f "$ssh_state_dir/id_ed25519" ] || [ ! -f "$ssh_state_dir/known_hosts" ]; then
      echo "Error: missing SSH key or known_hosts in $ssh_state_dir" >&2
      exit 1
    fi
    if [[ ",$profiles," != *",hao-img-relay,"* ]]; then
      profiles="${profiles:+${profiles},}hao-img-relay"
    fi
    services=(hao-img-ssh image-service)
  fi

  if [ "$sync_relay" -eq 1 ]; then
    echo "=== Syncing ops/hao-img/{relay.py,compose.yaml} to $REMOTE_HOST:$REMOTE_RELAY_DIR ==="
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$REMOTE_HOST" "sudo -n install -m 644 /dev/stdin '$REMOTE_RELAY_DIR/relay.py'" < "$REPO_ROOT/ops/hao-img/relay.py"
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$REMOTE_HOST" "sudo -n install -m 644 /dev/stdin '$REMOTE_RELAY_DIR/compose.yaml'" < "$REPO_ROOT/ops/hao-img/compose.yaml"
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$REMOTE_HOST" "cd '$REMOTE_RELAY_DIR' && sudo -n docker compose up -d --no-deps --force-recreate relay"
  fi

  echo "=== Deploying Compose services: ${services[*]} ==="
  local up_args=(up -d --wait)
  if [ "$no_build" -eq 1 ]; then
    up_args+=(--no-build)
  else
    up_args+=(--build)
  fi
  # Explicitly name services and never pass --remove-orphans so peer services in project=prod (e.g. diagram-service) are untouched.
  compose_cmd "$profiles" "${up_args[@]}" "${services[@]}"

  local status_args=(--env-file "$ENV_FILE" --remote "$REMOTE_HOST")
  [ "$skip_remote" -eq 1 ] && status_args+=(--skip-remote)
  cmd_status "${status_args[@]}"
}

cmd_rollback() {
  local target=""
  local list_only=0
  local skip_remote=0

  while [ $# -gt 0 ]; do
    case "$1" in
      --list|-l) list_only=1; shift ;;
      --env-file) ENV_FILE="$2"; shift 2 ;;
      --remote) REMOTE_HOST="$2"; shift 2 ;;
      --skip-remote) skip_remote=1; shift ;;
      -h|--help) usage; exit 0 ;;
      -*) echo "Unknown rollback option: $1" >&2; usage; exit 2 ;;
      *)
        if [ -z "$target" ]; then
          target="$1"
          shift
        else
          echo "Unexpected argument: $1" >&2
          usage
          exit 2
        fi
        ;;
    esac
  done

  if [ "$list_only" -eq 1 ] || [ -z "$target" ]; then
    echo "Available release snapshots in $RELEASES_DIR:"
    if [ ! -d "$RELEASES_DIR" ]; then
      echo "  (none)"
      exit 0
    fi
    local found=0
    for dir in "$RELEASES_DIR"/*; do
      [ -d "$dir" ] || continue
      found=1
      local name
      name="$(basename "$dir")"
      if [ -x "$dir/rollback.sh" ]; then
        printf '  - %s  [rollback.sh ready]\n' "$name"
      else
        printf '  - %s  [no executable rollback.sh]\n' "$name"
      fi
    done
    [ "$found" -eq 0 ] && echo "  (none)"
    exit 0
  fi

  local snap_dir="$target"
  if [ ! -d "$snap_dir" ]; then
    snap_dir="$RELEASES_DIR/$target"
  fi
  if [ ! -x "$snap_dir/rollback.sh" ]; then
    echo "Error: executable rollback.sh not found at $snap_dir/rollback.sh" >&2
    exit 1
  fi

  echo "=== Executing rollback snapshot: $snap_dir ==="
  "$snap_dir/rollback.sh"

  local status_args=(--env-file "$ENV_FILE" --remote "$REMOTE_HOST")
  [ "$skip_remote" -eq 1 ] && status_args+=(--skip-remote)
  cmd_status "${status_args[@]}"
}

main() {
  if [ $# -lt 1 ]; then
    usage
    exit 2
  fi
  local cmd="$1"
  shift
  case "$cmd" in
    status) cmd_status "$@" ;;
    deploy) cmd_deploy "$@" ;;
    rollback) cmd_rollback "$@" ;;
    -h|--help) usage ;;
    *) echo "Unknown command: $cmd" >&2; usage; exit 2 ;;
  esac
}

main "$@"
