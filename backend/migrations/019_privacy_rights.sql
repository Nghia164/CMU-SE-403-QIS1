-- Quyền của chủ thể dữ liệu (C28): xác nhận tuổi khi đăng ký, xóa tài khoản bằng cách ẩn danh (giữ khóa ngoại của đơn, đánh giá).
alter table users add column if not exists age_confirmed_at timestamptz;
alter table users add column if not exists deleted_at timestamptz;
alter table users drop constraint if exists users_status_check;
alter table users add constraint users_status_check check (status in ('active','locked','pending','deleted'));
-- Dọn dữ liệu theo thời hạn (C29) quét theo các cột thời gian này.
create index if not exists listing_drafts_updated on listing_drafts (updated_at);
create index if not exists ai_jobs_created on ai_jobs (created_at);
create index if not exists suggestion_history_created on suggestion_history (created_at);
create index if not exists refresh_tokens_expires on refresh_tokens (expires_at);
