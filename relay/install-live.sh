#!/bin/bash
# Adds instant chat (live.mjs) to the Hetzner server that already runs the relay. Safe to run again, also to update.
#   curl -fsSL https://raw.githubusercontent.com/lukasvnki-beep/football-live-duel/main/relay/install-live.sh | bash
# The relay is not touched. If anything goes wrong, the web server's old settings are put back.
set -euo pipefail
SRC=${LIVE_SRC:-https://raw.githubusercontent.com/lukasvnki-beep/football-live-duel/main/relay/live.mjs}
CF=/etc/caddy/Caddyfile
[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
[ -s /etc/relay.env ] || { echo "The relay is not installed on this server (/etc/relay.env is missing)."; exit 1; }
HOST=$(grep -oE '^[a-zA-Z0-9.-]+' "$CF" | head -1)
[ -n "$HOST" ] || { echo "No address found in $CF."; exit 1; }

mkdir -p /opt/live
curl -fsSL "$SRC" -o /opt/live/live.mjs.new
node --check /opt/live/live.mjs.new 2>/dev/null || { cp /opt/live/live.mjs.new /tmp/live-check.mjs; node --check /tmp/live-check.mjs; }
mv /opt/live/live.mjs.new /opt/live/live.mjs
cat > /etc/systemd/system/live.service <<'U'
[Unit]
Description=Football Live Duel instant chat
After=network-online.target
[Service]
EnvironmentFile=/etc/relay.env
ExecStart=/usr/bin/node /opt/live/live.mjs
Restart=always
DynamicUser=yes
LimitNOFILE=65536
MemoryMax=1500M
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload
systemctl enable live >/dev/null 2>&1
systemctl restart live

if ! grep -q '/live/' "$CF"; then
  cp "$CF" "$CF.before-live"
  printf '%s {\n  handle /live/* {\n    reverse_proxy 127.0.0.1:8081 {\n      flush_interval -1\n    }\n  }\n  handle {\n    reverse_proxy 127.0.0.1:8080\n  }\n}\n' "$HOST" > "$CF"
  if ! caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1 || ! systemctl reload caddy; then
    cp "$CF.before-live" "$CF"; systemctl reload caddy || true
    echo "PROBLEM: the web server refused the new settings. The old ones are back, nothing changed."; exit 1
  fi
fi
sleep 3
L=$(curl -fsS "https://$HOST/live/health" || true); R=$(curl -fsS "https://$HOST/health" || true)
echo "chat:  $L"; echo "relay: $R"
case "$L$R" in *'"ok":true'*'"ok":true'*) echo "ALL GOOD: instant chat is on.";; *) echo "PROBLEM: send a screenshot of this window to Claude."; exit 1;; esac
