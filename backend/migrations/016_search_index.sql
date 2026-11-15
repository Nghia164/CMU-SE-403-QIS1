-- Tìm kiếm tin (QA-P2): chỉ mục trigram cho cột search_text (đã bỏ dấu, chữ thường) và chỉ mục duyệt theo giá.
create extension if not exists pg_trgm;
create index if not exists listings_search_trgm on listings using gin (search_text gin_trgm_ops);
create index if not exists listings_price on listings (status, price);
