-- Nhật ký truy cập của Database Access Gateway (mỗi lời gọi của AI Service).
create table gateway_audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  service text not null,
  op text not null,
  method text not null,
  path text not null,
  status int not null,
  source text not null default '',     -- primary | backup
  duration_ms int not null default 0,
  request_id text not null default ''
);
create index gateway_audit_at on gateway_audit (at desc);
alter table gateway_audit enable row level security;

-- Gateway nên kết nối bằng role riêng, không dùng role chủ sở hữu. Nếu role `gateway` đã được tạo
-- (xem docs/BACKUP.md), cấp đúng các quyền nó cần và không hơn.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'gateway') then
    grant usage on schema public to gateway;
    grant select on listings, ai_jobs to gateway;
    grant select, insert on comparables, suggestion_history to gateway;
    grant update (embedding) on listings to gateway;
    grant insert on gateway_audit to gateway;
    grant usage on sequence gateway_audit_id_seq to gateway;
  end if;
end $$;