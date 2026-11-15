#!/bin/sh
# Tường lửa máy chủ Docker (Ubuntu/Debian, ufw): chỉ SSH và cổng 80/443 từ dải IP của Cloudflare (G3, G4).
# Docker tự chèn luật iptables cho cổng đã publish nên ufw một mình không chặn được cổng Docker; vì vậy infra/docker-compose.yml
# chỉ publish 80/443 ra ngoài và gắn mọi cổng khác vào 127.0.0.1. Script này là lớp thứ hai cho cổng 80/443.
#   sudo sh infra/server/firewall.sh            in các lệnh sẽ chạy (không đổi gì)
#   sudo sh infra/server/firewall.sh --apply    áp dụng
#   SSH_PORT=22 CF_IPS_FILE=...                 tùy chọn
set -eu
SSH_PORT="${SSH_PORT:-22}"
APPLY=0; [ "${1:-}" = "--apply" ] && APPLY=1
run() { echo "+ $*"; [ "$APPLY" = 1 ] && "$@" || true; }

V4=$(curl -fsS https://www.cloudflare.com/ips-v4)
V6=$(curl -fsS https://www.cloudflare.com/ips-v6)
[ -n "$V4" ] || { echo "Không tải được danh sách IP Cloudflare" >&2; exit 1; }

run ufw default deny incoming
run ufw default allow outgoing
run ufw allow "$SSH_PORT/tcp"
for ip in $V4 $V6; do
  run ufw allow from "$ip" to any port 80,443 proto tcp
done
run ufw --force enable
[ "$APPLY" = 1 ] || echo "(chưa áp dụng; thêm --apply để chạy thật. Kiểm tra SSH_PORT trước để khỏi tự khóa mình.)"
echo "Danh sách IP Cloudflare đổi hiếm khi nhưng có đổi: chạy lại mỗi vài tháng và cập nhật set_real_ip_from trong infra/nginx/nginx.conf."
