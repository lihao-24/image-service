#!/bin/sh
set -eu

SSH_HOST="${HAO_IMG_SSH_HOST:?HAO_IMG_SSH_HOST is required}"
SSH_PORT="${HAO_IMG_SSH_PORT:-22}"
SSH_USER="${HAO_IMG_SSH_USER:-ops}"
REMOTE_SOCKET="${HAO_IMG_REMOTE_SOCKET:-/opt/gpt-stack/focal-relay/socket/relay.sock}"
LOCAL_SOCKET="${HAO_IMG_LOCAL_SOCKET:-/run/hao-img/relay.sock}"

umask 0177

STOPPING=0
SSH_PID=""

cleanup() {
  STOPPING=1
  if [ -n "$SSH_PID" ] && kill -0 "$SSH_PID" 2>/dev/null; then
    kill -TERM "$SSH_PID" 2>/dev/null || true
    wait "$SSH_PID" 2>/dev/null || true
  fi
  rm -f "$LOCAL_SOCKET"
  exit 0
}

trap cleanup TERM INT

while [ "$STOPPING" -eq 0 ]; do
  rm -f "$LOCAL_SOCKET"
  /usr/bin/ssh \
    -N -T \
    -p "$SSH_PORT" \
    -i /tmp/ssh/id_ed25519 \
    -o IdentitiesOnly=yes \
    -o BatchMode=yes \
    -o StrictHostKeyChecking=yes \
    -o UserKnownHostsFile=/tmp/ssh/known_hosts \
    -o GlobalKnownHostsFile=/dev/null \
    -o ExitOnForwardFailure=yes \
    -o ServerAliveInterval=15 \
    -o ServerAliveCountMax=3 \
    -o ConnectTimeout=10 \
    -o StreamLocalBindUnlink=yes \
    -o StreamLocalBindMask=0177 \
    -o ForwardAgent=no \
    -o ForwardX11=no \
    -o RequestTTY=no \
    -o CheckHostIP=no \
    -L "${LOCAL_SOCKET}:${REMOTE_SOCKET}" \
    "${SSH_USER}@${SSH_HOST}" &
  SSH_PID=$!

  set +e
  wait "$SSH_PID"
  RC=$?
  set -e
  SSH_PID=""
  rm -f "$LOCAL_SOCKET"

  if [ "$STOPPING" -ne 0 ]; then
    exit 0
  fi

  echo "[hao-img-ssh] ssh exited with code ${RC}; reconnecting in 2s" >&2
  sleep 2 &
  WAIT_PID=$!
  set +e
  wait "$WAIT_PID"
  set -e
done
