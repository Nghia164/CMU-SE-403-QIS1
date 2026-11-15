-- RLS đang bật mà không có policy, nên role `gateway` (không phải chủ sở hữu, không bỏ qua RLS)
-- không đọc hay ghi được gì. Cấp policy riêng cho đúng role này, chỉ trên các bảng nó cần.
-- Chỉ có tác dụng nếu role `gateway` đã tồn tại; có thể chạy lại an toàn.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'gateway') then
    return;
  end if;

  grant usage on schema public to gateway;
  grant select on listings, ai_jobs to gateway;
  grant select, insert on comparables, suggestion_history to gateway;
  grant update (embedding) on listings to gateway;
  grant insert on gateway_audit to gateway;
  grant usage on sequence gateway_audit_id_seq to gateway;

  drop policy if exists gateway_read on listings;
  create policy gateway_read on listings for select to gateway using (true);
  drop policy if exists gateway_embed on listings;
  create policy gateway_embed on listings for update to gateway using (true) with check (true);
  drop policy if exists gateway_read on ai_jobs;
  create policy gateway_read on ai_jobs for select to gateway using (true);
  drop policy if exists gateway_read on comparables;
  create policy gateway_read on comparables for select to gateway using (true);
  drop policy if exists gateway_write on comparables;
  create policy gateway_write on comparables for insert to gateway with check (true);
  drop policy if exists gateway_read on suggestion_history;
  create policy gateway_read on suggestion_history for select to gateway using (true);
  drop policy if exists gateway_write on suggestion_history;
  create policy gateway_write on suggestion_history for insert to gateway with check (true);
  drop policy if exists gateway_write on gateway_audit;
  create policy gateway_write on gateway_audit for insert to gateway with check (true);
end $$;