#!/bin/sh
set -eu

: "${HAO_IMG_SSH_HOST:?HAO_IMG_SSH_HOST is required when hao-img-relay profile is enabled}"
LOCAL_SOCKET="${HAO_IMG_LOCAL_SOCKET:-/run/hao-img/relay.sock}"
SOCKET_DIR="$(dirname "$LOCAL_SOCKET")"

if [ ! -f /ssh-keys/id_ed25519 ] || [ ! -f /ssh-keys/known_hosts ]; then
  echo "Missing /ssh-keys/id_ed25519 or /ssh-keys/known_hosts" >&2
  exit 1
fi

rm -rf /tmp/ssh
mkdir -p /tmp/ssh
cp /ssh-keys/id_ed25519 /tmp/ssh/id_ed25519
cp /ssh-keys/known_hosts /tmp/ssh/known_hosts
chown -R 1001:1001 /tmp/ssh
chmod 0700 /tmp/ssh
chmod 0600 /tmp/ssh/id_ed25519
chmod 0644 /tmp/ssh/known_hosts

mkdir -p "$SOCKET_DIR"
chown 1001:1001 "$SOCKET_DIR"
chmod 0700 "$SOCKET_DIR"
rm -f "$LOCAL_SOCKET"

exec su-exec 1001:1001 /usr/local/bin/ssh-run.sh
