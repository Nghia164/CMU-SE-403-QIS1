-- Nhật ký quản trị chỉ-ghi-thêm (US-5.4): cấm sửa và xóa từng dòng ở mức CSDL.
create or replace function audit_logs_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'audit_logs là chỉ-ghi-thêm';
end $$;
drop trigger if exists audit_logs_no_update on audit_logs;
create trigger audit_logs_no_update before update or delete on audit_logs
  for each row execute function audit_logs_append_only();
