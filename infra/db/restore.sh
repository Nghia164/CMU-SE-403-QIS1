#!/bin/sh
# Khôi phục từ file sao lưu vào một CSDL RỖNG (đã tạo sẵn, chưa có bảng của ứng dụng).
#   restore.sh <file.dump> <target-url>
# Không bao giờ ghi đè CSDL đang có dữ liệu: dừng nếu bảng users đã tồn tại.
set -eu
FILE="${1:?dùng: restore.sh <file.dump> <target-url>}"
TARGET="${2:?dùng: restore.sh <file.dump> <target-url>}"
if [ "$(psql "$TARGET" -Atc "select to_regclass('public.users') is not null")" = "t" ]; then
  echo "Từ chối: CSDL đích đã có bảng users. Hãy khôi phục vào CSDL rỗng." >&2
  exit 1
fi
# Tạo trước các extension mà schema cần (pg_dump --schema=public không đưa extension vào file): vector (migration 001),
# pg_trgm (016); thêm mọi extension khác nếu file có. Chỉ mục tham chiếu public.<opclass> nên đặt extension ở schema public.
for ext in vector pg_trgm $(pg_restore -l "$FILE" | grep ' EXTENSION - ' | awk '{print $NF}' | grep -v '^plpgsql$'); do
  psql "$TARGET" -v ON_ERROR_STOP=1 -c "create extension if not exists \"$ext\" schema public" >/dev/null
done
# Bỏ schema public và extension khỏi danh sách khôi phục: CSDL đích đã có sẵn (extension tạo ở trên).
LIST=$(mktemp)
pg_restore -l "$FILE" | grep -v -E ' SCHEMA - public|EXTENSION ' > "$LIST"
pg_restore --no-owner --no-privileges --exit-on-error -L "$LIST" -d "$TARGET" "$FILE"
rm -f "$LIST"
echo "Đã khôi phục. Kiểm tra: psql \"$TARGET\" -c 'select count(*) from users'"