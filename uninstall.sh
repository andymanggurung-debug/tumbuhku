#!/usr/bin/env bash
set -euo pipefail

SERVICE_NAME="tumbuhku-bot"
SERVICE_USER="tumbuhku"

if [[ $EUID -ne 0 ]]; then
  echo "Jalankan dengan sudo: sudo bash $0"
  exit 1
fi

systemctl disable --now "$SERVICE_NAME" 2>/dev/null || true
rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
systemctl daemon-reload
rm -rf /etc/tumbuhku /opt/tumbuhku-bot
userdel "$SERVICE_USER" 2>/dev/null || true
echo "Uninstalled $SERVICE_NAME."
