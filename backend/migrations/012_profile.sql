-- Hồ sơ người dùng (US-8.1): số điện thoại, địa chỉ, giới thiệu, ảnh đại diện (khóa tệp trên R2).
alter table users add column if not exists phone text not null default '';
alter table users add column if not exists address text not null default '';
alter table users add column if not exists bio text not null default '';
alter table users add column if not exists avatar_key text not null default '';
