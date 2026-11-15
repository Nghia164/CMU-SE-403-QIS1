#!/bin/sh
# Sinh /tmp/alertmanager.yml từ biến môi trường rồi chạy Alertmanager.
# Kênh nhận cảnh báo (đặt kênh nào dùng kênh đó, đặt nhiều kênh cũng được; không đặt kênh nào thì cảnh báo chỉ hiện ở Prometheus/Grafana):
#   ALERT_SLACK_WEBHOOK_URL            Slack, hoặc Discord (thêm /slack vào cuối URL webhook của Discord)
#   ALERT_TELEGRAM_BOT_TOKEN + ALERT_TELEGRAM_CHAT_ID
#   ALERT_EMAIL_TO + ALERT_SMTP_HOST (host:port) [+ ALERT_SMTP_USER, ALERT_SMTP_PASS, ALERT_EMAIL_FROM]
set -eu
OUT=/tmp/alertmanager.yml
{
  echo "route:"
  echo "  receiver: ops"
  echo "  group_by: [alertname]"
  echo "  group_wait: 30s"
  echo "  group_interval: 5m"
  echo "  repeat_interval: 4h"
  echo "inhibit_rules:"
  echo "  - source_matchers: [severity=\"critical\"]"
  echo "    target_matchers: [severity=\"warning\"]"
  echo "    equal: [alertname]"
  echo "receivers:"
  echo "  - name: ops"
  if [ -n "${ALERT_SLACK_WEBHOOK_URL:-}" ]; then
    echo "    slack_configs:"
    echo "      - api_url: '${ALERT_SLACK_WEBHOOK_URL}'"
    echo "        send_resolved: true"
    echo "        title: '{{ .CommonLabels.alertname }} ({{ .Status }})'"
    echo "        text: '{{ range .Alerts }}{{ .Annotations.summary }} {{ .Annotations.description }}{{ \"\\n\" }}{{ end }}'"
  fi
  if [ -n "${ALERT_TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${ALERT_TELEGRAM_CHAT_ID:-}" ]; then
    echo "    telegram_configs:"
    echo "      - bot_token: '${ALERT_TELEGRAM_BOT_TOKEN}'"
    echo "        chat_id: ${ALERT_TELEGRAM_CHAT_ID}"
    echo "        send_resolved: true"
    echo "        parse_mode: ''"
    echo "        message: '{{ range .Alerts }}[{{ .Status }}] {{ .Labels.alertname }}: {{ .Annotations.summary }}{{ \"\\n\" }}{{ end }}'"
  fi
  if [ -n "${ALERT_EMAIL_TO:-}" ] && [ -n "${ALERT_SMTP_HOST:-}" ]; then
    echo "    email_configs:"
    echo "      - to: '${ALERT_EMAIL_TO}'"
    echo "        from: '${ALERT_EMAIL_FROM:-masm-alerts@localhost}'"
    echo "        smarthost: '${ALERT_SMTP_HOST}'"
    echo "        auth_username: '${ALERT_SMTP_USER:-}'"
    echo "        auth_password: '${ALERT_SMTP_PASS:-}'"
    echo "        send_resolved: true"
  fi
} > "$OUT"
exec /bin/alertmanager --config.file="$OUT" --storage.path=/alertmanager "$@"
