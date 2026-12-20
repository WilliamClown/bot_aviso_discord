#!/usr/bin/env bash
set -euo pipefail

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Rode como root."
  exit 1
fi

id discordbot >/dev/null 2>&1 || useradd --system --home /opt/discord-bot-avisos --shell /usr/sbin/nologin discordbot
mkdir -p /opt/discord-bot-avisos/data

apt-get update
apt-get install -y ca-certificates curl xz-utils

if ! command -v node >/dev/null 2>&1 || ! node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"; then
  cd /tmp
  curl -fsSLO https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt
  NODE_PKG="$(awk '/linux-x64\.tar\.xz$/ { print $2; exit }' SHASUMS256.txt)"
  curl -fsSLO "https://nodejs.org/dist/latest-v22.x/${NODE_PKG}"
  grep " ${NODE_PKG}$" SHASUMS256.txt | sha256sum -c -
  tar -xJf "${NODE_PKG}" -C /usr/local --strip-components=1
fi

node -v
npm -v
