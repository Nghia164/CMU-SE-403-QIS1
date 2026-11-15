#!/bin/sh
# Bật đồng bộ liên tục Primary -> Backup bằng logical replication.
#   PRIMARY_URL  chuỗi kết nối Primary (với Supabase: kết nối Direct, cổng 5432, không qua pooler)
#   BACKUP_URL   chuỗi kết nối Backup (dùng để chạy lệnh)
#   PRIMARY_CONN chuỗi kết nối Primary mà *Backup* dùng để nối tới (mặc định = PRIMARY_URL)
# Replication không sao chép DDL: phải chạy migration trên cả hai DB trước (cmd/migrate).
# Bảng schema_migrations và categories không đồng bộ: mỗi bên tự có từ migration.
set -eu
: "${PRIMARY_URL:?}" "${BACKUP_URL:?}"
PRIMARY_CONN="${PRIMARY_CONN:-$PRIMARY_URL}"

TABLES=$(psql "$PRIMARY_URL" -Atc "select string_agg(format('%I.%I', schemaname, tablename), ', ' order by tablename)
  from pg_tables where schemaname='public' and tablename not in ('schema_migrations','categories')")

# Publication: tạo mới hoặc cập nhật danh sách bảng (chạy lại sau khi thêm bảng mới).
psql "$PRIMARY_URL" -v ON_ERROR_STOP=1 <<SQL
do \$\$
begin
  if not exists (select 1 from pg_publication where pubname='masm_pub') then
    execute 'create publication masm_pub for table $TABLES';
  else
    execute 'alter publication masm_pub set table $TABLES';
  end if;
end \$\$;
SQL

# Subscription trên Backup.
if [ "$(psql "$BACKUP_URL" -Atc "select count(*) from pg_subscription where subname='masm_sub'")" = "0" ]; then
  psql "$BACKUP_URL" -v ON_ERROR_STOP=1 -c "create subscription masm_sub connection '$PRIMARY_CONN' publication masm_pub with (copy_data = true)"
else
  psql "$BACKUP_URL" -v ON_ERROR_STOP=1 -c "alter subscription masm_sub refresh publication"
fi
echo "Đã bật replication. Kiểm tra: psql \"\$BACKUP_URL\" -c 'select * from pg_stat_subscription'"