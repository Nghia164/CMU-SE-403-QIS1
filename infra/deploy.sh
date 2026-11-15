#!/bin/sh
# Triển khai trên máy chủ production: kéo image đã build từ GHCR, khởi động lại, chờ khỏe, lỗi thì quay về bản trước.
#   infra/deploy.sh <tag>        tag = commit sha hoặc latest (mặc định latest)
#   infra/deploy.sh rollback     về bản trước (đã lưu ở infra/.deploy.prev)
# Biến môi trường:
#   REGISTRY       tiền tố image (mặc định ghcr.io/$GHCR_OWNER); image là $REGISTRY/masm-backend và $REGISTRY/masm-ai-service
#   GHCR_OWNER     chủ tổ chức/tài khoản GitHub (chữ thường); bắt buộc nếu không đặt REGISTRY
#   SKIP_PULL=1    không kéo image (dùng khi image đã có sẵn trên máy)
#   WAIT_SECONDS   thời gian chờ các dịch vụ khỏe (mặc định 180)
# Cấu hình (bí mật, COMPOSE_PROFILES=ha,backup...) nằm trong infra/.env. Tag đang chạy lưu ở infra/.deploy.env (không commit).
# Migration CSDL do backend tự áp dụng khi khởi động.
set -eu
cd "$(dirname "$0")"
ENV_FILE="${ENV_FILE:-.env}"   # chỉ đổi khi thử
[ -f "$ENV_FILE" ] || { echo "Thiếu infra/$ENV_FILE (xem docs/DEPLOYMENT.md mục 3)" >&2; exit 1; }
WAIT="${WAIT_SECONDS:-180}"
REG="${REGISTRY:-ghcr.io/${GHCR_OWNER:?đặt GHCR_OWNER hoặc REGISTRY}}"

dc() { docker compose --env-file "$ENV_FILE" --env-file .deploy.env "$@"; }

current_tag() { [ -f .deploy.env ] && sed -n 's/^DEPLOY_TAG=//p' .deploy.env || true; }

write_env() { # $1 = tag
  printf 'DEPLOY_TAG=%s\nBACKEND_IMAGE=%s/masm-backend:%s\nAI_IMAGE=%s/masm-ai-service:%s\n' "$1" "$REG" "$1" "$REG" "$1" > .deploy.env
}

wait_healthy() {
  end=$(( $(date +%s) + WAIT ))
  while [ "$(date +%s)" -lt "$end" ]; do
    # Dịch vụ không có healthcheck có Health rỗng; chỉ coi là xấu khi starting/unhealthy hoặc container không chạy.
    bad=$(dc ps --all --format '{{.Service}} {{.State}} {{.Health}}' | awk '$2 != "running" && $2 != "exited" || $3 == "starting" || $3 == "unhealthy" {print $1}' | tr '\n' ' ')
    [ -z "$bad" ] && return 0
    sleep 5
  done
  echo "Chưa khỏe sau ${WAIT}s: $bad" >&2
  return 1
}

if [ "${1:-latest}" = "rollback" ]; then
  [ -f .deploy.prev ] || { echo "Không có bản trước để quay về" >&2; exit 1; }
  TAG=$(cat .deploy.prev)
else
  TAG="${1:-latest}"
fi

PREV=$(current_tag)
write_env "$TAG"
if [ -z "${SKIP_PULL:-}" ]; then dc pull backend ai-service; fi

if dc up -d --remove-orphans --no-build && wait_healthy; then
  [ -n "$PREV" ] && [ "$PREV" != "$TAG" ] && echo "$PREV" > .deploy.prev
  echo "Đã triển khai $TAG"
  dc ps --format 'table {{.Service}}\t{{.Status}}'
  exit 0
fi

echo "Triển khai $TAG lỗi." >&2
if [ -n "$PREV" ] && [ "$PREV" != "$TAG" ]; then
  echo "Quay về $PREV" >&2
  write_env "$PREV"
  dc up -d --remove-orphans --no-build && wait_healthy || echo "Bản $PREV cũng chưa khỏe: xem docker compose logs" >&2
fi
exit 1
