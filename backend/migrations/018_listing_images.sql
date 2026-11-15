-- Ảnh của tin đăng (SRS O1): danh sách khóa object trong R2 (uploads/<user>/<id>.jpg); ảnh thu nhỏ là <id>.thumb.jpg.
alter table listings add column if not exists image_keys text[] not null default '{}';
