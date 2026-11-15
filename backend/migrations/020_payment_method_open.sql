-- QA-M2 (H7): thêm PaymentProvider mới không được đòi sửa CSDL. Ràng buộc cũ liệt kê cứng ('vnpay','momo','demo') nên một nhà cung cấp
-- mới (tên bất kỳ) làm checkout lỗi 500 trên Postgres (phát hiện khi kiểm thử đổi nhà cung cấp). Chỉ giữ ràng buộc về dạng tên.
alter table orders drop constraint if exists orders_method_check;
alter table orders add constraint orders_method_check check (method ~ '^[a-z][a-z0-9_-]{1,31}$');
