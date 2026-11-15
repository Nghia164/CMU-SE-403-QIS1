-- Nhắn tin giữa người mua và người bán (US-8.4): mỗi cặp (tin, người mua) một hội thoại.
create table if not exists conversations (
  id text primary key,
  listing_id text not null references listings(id) on delete cascade,
  listing_title text not null default '',
  buyer_id text not null references users(id),
  seller_id text not null references users(id),
  last_message text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (listing_id, buyer_id)
);
create index if not exists conversations_buyer on conversations (buyer_id, updated_at desc);
create index if not exists conversations_seller on conversations (seller_id, updated_at desc);

create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations(id) on delete cascade,
  sender_id text not null references users(id),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conv on messages (conversation_id, created_at);

create table if not exists conversation_reads (
  conversation_id text not null references conversations(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table conversations enable row level security;
alter table messages enable row level security;
alter table conversation_reads enable row level security;
