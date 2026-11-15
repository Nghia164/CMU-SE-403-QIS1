/** Kiểm tra form đăng nhập/đăng ký phía máy khách (cùng thông điệp với web). Máy chủ vẫn kiểm tra lại. */

export type FieldErrors = Partial<Record<"name" | "email" | "password" | "agree" | "age", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin(email: string, password: string): FieldErrors {
  const e: FieldErrors = {};
  if (!EMAIL.test(email.trim())) e.email = "Email chưa đúng định dạng, ví dụ ban@email.com";
  if (password.length < 8) e.password = "Mật khẩu cần ít nhất 8 ký tự";
  return e;
}

export function validateRegister(f: { name: string; email: string; password: string; agree: boolean; age: boolean }): FieldErrors {
  const e = validateLogin(f.email, f.password);
  if (!f.name.trim()) e.name = "Nhập tên hiển thị của bạn";
  else if (f.name.trim().length > 60) e.name = "Tên hiển thị tối đa 60 ký tự";
  if (f.password.length > 72) e.password = "Mật khẩu tối đa 72 ký tự";
  // Không tick sẵn: người dùng phải tự đồng ý (Nghị định 356/2025 Điều 6).
  if (!f.agree) e.agree = "Bạn cần đồng ý Điều khoản và Chính sách quyền riêng tư để tạo tài khoản";
  if (!f.age) e.age = "Bạn cần xác nhận mình từ đủ 16 tuổi để tạo tài khoản";
  return e;
}

export const hasErrors = (e: FieldErrors): boolean => Object.keys(e).length > 0;
