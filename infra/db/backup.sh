#!/bin/sh
# Sao lưu logic toàn bộ Primary ra một file (pg_dump định dạng custom, nén).
#   PRIMARY_URL  chuỗi kết nối Primary
#   BACKUP_DIR   thư mục chứa file sao lưu (mặc định ./backups)
# In ra đường dẫn file. Giữ file ở nơi khác Supabase (ví dụ Cloudflare R2) để khôi phục khi mất cả project.
set -eu
: "${PRIMARY_URL:?}"
DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$DIR"
OUT="$DIR/masm-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump "$PRIMARY_URL" --format=custom --no-owner --no-privileges --schema=public -f "$OUT"
echo "$OUT"