-- Bản nháp wizard đăng tin (US-2.9): bản AI gợi ý và bản người bán sửa lưu riêng.
create table if not exists listing_drafts (
  id text primary key,
  seller_id text not null references users(id) on delete cascade,
  job_id text not null default '',
  image_keys text[] not null default '{}',
  ai jsonb,
  form jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listing_drafts_seller on listing_drafts (seller_id, updated_at desc);
alter table listing_drafts enable row level security;
