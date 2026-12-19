#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BOT_DIR="$APP_DIR/bot"
ENV_DIR="/etc/tumbuhku"
ENV_FILE="$ENV_DIR/bot.env"
SERVICE_NAME="tumbuhku-bot"
SERVICE_USER="tumbuhku"
DEFAULT_URL="https://andymanggurung-debug.github.io/tumbuhku/"

if [[ $EUID -ne 0 ]]; then
  echo "Jalankan dengan sudo: sudo bash $0"
  exit 1
fi

if [[ -f "$ENV_FILE" ]]; then
  set -a
  source "$ENV_FILE"
  set +a
  echo "Menggunakan konfigurasi yang sudah ada di $ENV_FILE."
else
  read -rsp "Masukkan BOT_TOKEN dari @BotFather: " BOT_TOKEN
  echo ""
  if [[ -z "$BOT_TOKEN" ]]; then
    echo "Error: BOT_TOKEN tidak boleh kosong."
    exit 1
  fi

  read -rp "Masukkan MINI_APP_URL [$DEFAULT_URL]: " MINI_APP_URL
  MINI_APP_URL="${MINI_APP_URL:-$DEFAULT_URL}"
  [[ "$MINI_APP_URL" != */ ]] && MINI_APP_URL="${MINI_APP_URL}/"
fi

if ! id "$SERVICE_USER" &>/dev/null; then
  useradd --system --no-create-home --shell /usr/sbin/nologin "$SERVICE_USER"
fi

mkdir -p "$ENV_DIR"
cat > "$ENV_FILE" <<EOF
BOT_TOKEN=$BOT_TOKEN
MINI_APP_URL=$MINI_APP_URL
EOF
chown "$SERVICE_USER:$SERVICE_USER" "$ENV_FILE"
chmod 600 "$ENV_FILE"

cd "$BOT_DIR"
npm ci
npm run build

# Set Telegram chat menu button
set -a
source "$ENV_FILE"
set +a
node "$BOT_DIR/dist/set-menu.js"

# Install runtime files to /opt/tumbuhku-bot so unprivileged user can access them with ProtectHome=true
OPT_DIR="/opt/tumbuhku-bot"
mkdir -p "$OPT_DIR"
cp -r "$BOT_DIR/dist" "$BOT_DIR/node_modules" "$BOT_DIR/package.json" "$OPT_DIR/"
chown -R "$SERVICE_USER:$SERVICE_USER" "$OPT_DIR"

cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=TumbuhKu Telegram Bot (grammY long polling)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$SERVICE_USER
Group=$SERVICE_USER
WorkingDirectory=$OPT_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$(command -v node) $OPT_DIR/dist/index.js
Restart=on-failure
RestartSec=5
MemoryMax=256M
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now "$SERVICE_NAME"
systemctl restart "$SERVICE_NAME"
sleep 2
systemctl is-active --quiet "$SERVICE_NAME" && echo "OK: $SERVICE_NAME berjalan."
