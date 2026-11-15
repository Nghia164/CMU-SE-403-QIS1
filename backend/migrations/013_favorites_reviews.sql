-- Yêu thích (US-8.5) và đánh giá người bán (US-8.3).
create table if not exists favorites (
  user_id text not null references users(id) on delete cascade,
  listing_id text not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index if not exists favorites_user on favorites (user_id, created_at desc);

create table if not exists reviews (
  id text primary key,
  order_id text not null unique references orders(id) on delete cascade,
  seller_id text not null references users(id),
  buyer_id text not null references users(id),
  buyer_name text not null default '',
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reviews_seller on reviews (seller_id, created_at desc);
alter table favorites enable row level security;
alter table reviews enable row level security;
