-- Đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư (US-9.1, BC-7): lưu phiên bản và thời điểm đồng ý.
-- Tài khoản có sẵn có terms_version rỗng, nên phải đồng ý ở lần đăng nhập kế tiếp.
alter table users add column terms_version text not null default '';
alter table users add column terms_accepted_at timestamptz;
