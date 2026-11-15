-- Giỏ hàng, thanh toán giả lập và đăng tin không cần Admin duyệt (docs/PLAN.md mục 8).
-- Đơn mới sinh ra ở trạng thái 'paid' với method 'demo'; không còn pending_payment/cancelled/refunded cho đơn mới
-- (các giá trị cũ vẫn được phép để không phá dữ liệu đã có).
alter table orders drop constraint if exists orders_method_check;
alter table orders add constraint orders_method_check check (method in ('vnpay','momo','demo'));

-- Tin đăng hiển thị ngay (active). 'draft' dành cho bản nháp, 'removed' là tin bị Admin gỡ (có thể khôi phục).
alter table listings drop constraint if exists listings_status_check;
alter table listings add constraint listings_status_check
  check (status in ('draft','pending_review','active','rejected','sold','hidden','removed'));
alter table listings alter column status set default 'active';

-- Giỏ hàng: không giữ hàng, chỉ lưu ý định mua.
create table cart_items (
  user_id text not null references users(id) on delete cascade,
  listing_id text not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- Kết quả thanh toán theo idempotency key: gửi lại cùng key trả đúng kết quả cũ, không tạo đơn mới.
create table checkouts (
  user_id text not null references users(id) on delete cascade,
  key text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Bảng mới phải bật RLS ngay (docs/SUPABASE.md): anon key không đọc/ghi được gì.
alter table cart_items enable row level security;
alter table checkouts enable row level security;
