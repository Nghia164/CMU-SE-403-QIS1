-- Hạn mức gợi ý AI theo người dùng (US-2.10, US-5.7, CN-6).
-- Bộ đếm theo ngày giờ Việt Nam (ngày do ứng dụng tính, truyền vào cột date).
create table ai_usage (
  user_id text not null references users(id) on delete cascade,
  day date not null,
  used int not null default 0 check (used >= 0),
  primary key (user_id, day)
);

-- scope = 'default' là hạn mức mặc định; scope = mã người dùng là hạn mức riêng.
create table ai_quota_limits (
  scope text primary key,
  max_per_day int not null check (max_per_day >= 0),
  updated_at timestamptz not null default now()
);

alter table ai_usage enable row level security;
alter table ai_quota_limits enable row level security;
