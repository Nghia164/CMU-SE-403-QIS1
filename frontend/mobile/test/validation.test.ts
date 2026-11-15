import assert from "node:assert/strict";
import { test } from "node:test";
import { hasErrors, validateLogin, validateRegister } from "../src/validation.ts";

test("đăng nhập hợp lệ không có lỗi", () => {
  assert.equal(hasErrors(validateLogin("ban@email.com", "matkhau123")), false);
});

test("email sai định dạng và mật khẩu ngắn bị báo", () => {
  const e = validateLogin("khong-phai-email", "123");
  assert.match(e.email!, /Email/);
  assert.match(e.password!, /8 ký tự/);
});

test("đăng ký bắt buộc tên và đồng ý điều khoản", () => {
  const e = validateRegister({ name: "  ", email: "a@b.vn", password: "matkhau123", agree: false, age: false });
  assert.ok(e.name);
  assert.ok(e.agree);
  assert.equal(e.email, undefined);
});

test("đăng ký hợp lệ", () => {
  assert.equal(hasErrors(validateRegister({ name: "Lan", email: "lan@b.vn", password: "matkhau123", agree: true, age: true })), false);
});

test("giới hạn độ dài tên và mật khẩu theo OpenAPI", () => {
  const e = validateRegister({ name: "x".repeat(61), email: "a@b.vn", password: "p".repeat(73), agree: true, age: true });
  assert.ok(e.name);
  assert.ok(e.password);
});
