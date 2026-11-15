#!/bin/sh
# Sao lưu Primary theo lịch, giữ BACKUP_KEEP bản mới nhất (PRIVACY: 7 bản). Chạy trong container `db-dump` (profile "backup").
#   PRIMARY_URL            chuỗi kết nối Primary (với Supabase nên dùng kết nối Direct hoặc Session pooler, KHÔNG dùng Transaction pooler)
#   BACKUP_INTERVAL_HOURS  mặc định 24
#   BACKUP_KEEP            mặc định 7
#   BACKUP_DIR             mặc định /backups (volume)
#   BACKUP_ONCE=1          chạy một lần rồi thoát (dùng để thử)
# File lưu cùng máy chủ nên KHÔNG thay thế bản sao ngoài máy chủ: kéo thư mục này về nơi khác (docs/BACKUP.md).
set -eu
: "${PRIMARY_URL:?}"
DIR="${BACKUP_DIR:-/backups}"
KEEP="${BACKUP_KEEP:-7}"
HOURS="${BACKUP_INTERVAL_HOURS:-24}"
mkdir -p "$DIR"
while true; do
  TMP="$DIR/.running.dump"
  if pg_dump "$PRIMARY_URL" --format=custom --no-owner --no-privileges --schema=public -f "$TMP"; then
    OUT="$DIR/masm-$(date -u +%Y%m%dT%H%M%SZ).dump"
    mv "$TMP" "$OUT"
    # Bản hỏng thì không tính là bản sao lưu: pg_restore phải đọc được mục lục.
    if pg_restore -l "$OUT" >/dev/null; then
      echo "$(date -u +%FT%TZ) sao lưu xong: $OUT ($(wc -c < "$OUT") byte)"
      date -u +%s > "$DIR/last_success"
    else
      echo "$(date -u +%FT%TZ) LỖI: $OUT không đọc được, xóa" >&2
      rm -f "$OUT"
      [ "${BACKUP_ONCE:-}" = "1" ] && exit 1
    fi
    # Chỉ xóa bản cũ sau khi có bản mới tốt, để lỗi liên tiếp không làm mất hết bản sao lưu.
    ls -1t "$DIR"/masm-*.dump 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do rm -f "$old"; done
  else
    rm -f "$TMP"
    echo "$(date -u +%FT%TZ) LỖI: pg_dump thất bại" >&2
    [ "${BACKUP_ONCE:-}" = "1" ] && exit 1
  fi
  [ "${BACKUP_ONCE:-}" = "1" ] && exit 0
  sleep $((HOURS * 3600))
done
