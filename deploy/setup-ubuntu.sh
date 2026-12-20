#!/usr/bin/env bash
set -euo pipefail

APP_DIR=/opt/discord-bot-avisos
APP_USER=discordbot

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Rode como root: bash deploy/setup-ubuntu.sh"
  exit 1
fi

id "$APP_USER" >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$APP_DIR/data"

if [[ ! -f "$APP_DIR/.env" ]]; then
  echo "Coloque o arquivo .env em $APP_DIR/.env antes de iniciar o serviço."
  exit 1
fi

cd "$APP_DIR"
npm ci
npm run build
chown -R "$APP_USER:$APP_USER" "$APP_DIR"
chmod 600 "$APP_DIR/.env"

NODE_BIN="$(command -v node)"
install -m 644 "$APP_DIR/deploy/discord-bot-avisos.service" /etc/systemd/system/discord-bot-avisos.service
sed -i "s|^ExecStart=.*|ExecStart=${NODE_BIN} ${APP_DIR}/dist/index.js|" /etc/systemd/system/discord-bot-avisos.service

systemctl daemon-reload
systemctl enable --now discord-bot-avisos.service
systemctl --no-pager --full status discord-bot-avisos.service
