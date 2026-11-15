-- Thiết bị nhận thông báo đẩy (F6). Token do Expo/FCM/APNs cấp, mỗi token thuộc một người dùng tại một thời điểm.
create table if not exists device_tokens (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists device_tokens_user on device_tokens (user_id);
alter table device_tokens enable row level security;
