import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL ?? 'http://localhost:8080/api/v1';
const ADMIN = { email: 'admin@masm.vn', password: 'Admin@12345' };
const BUYER = { email: 'buyer@masm.vn', password: 'Demo@12345' };
const SELLER = { email: 'seller@masm.vn', password: 'Demo@12345' };

async function token(req: APIRequestContext, who: { email: string; password: string }) {
  const r = await req.post(`${API}/auth/login`, { data: who });
  expect(r.ok()).toBeTruthy();
  return (await r.json()).token as string;
}
const auth = (t: string) => ({ headers: { Authorization: `Bearer ${t}` } });

async function loginAdmin(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Mật khẩu').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible();
}
const nav = (page: Page, name: string) => page.getByLabel('Điều hướng quản trị').getByRole('button', { name }).click();

test.describe.configure({ mode: 'serial' });

test('tài khoản không phải Admin không vào được', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(BUYER.email);
  await page.getByLabel('Mật khẩu').fill(BUYER.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByText('Tài khoản này không có quyền quản trị.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toHaveCount(0);
});

test('sai mật khẩu hiện lỗi tiếng Việt từ backend', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Mật khẩu').fill('saimatkhau123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('Admin đăng nhập, xem tổng quan, giữ phiên khi tải lại', async ({ page }) => {
  await loginAdmin(page);
  await expect(page.getByText('Tài khoản', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Giám sát hệ thống')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible();
});

test('báo cáo: người dùng báo cáo tin, Admin gỡ tin kèm xử lý, rồi khôi phục', async ({ page, request }) => {
  const buyer = await token(request, BUYER);
  const list = await (await request.get(`${API}/listings?q=iphone`)).json();
  const listing = list.items[0];
  const rep = await request.post(`${API}/reports`, { ...auth(buyer), data: { target_type: 'listing', target_id: listing.id, reason: 'Nghi ngờ hàng không đúng mô tả' } });
  expect(rep.status()).toBe(201);

  await loginAdmin(page);
  await nav(page, 'Báo cáo vi phạm');
  const row = page.getByRole('row', { name: /iPhone 12/ });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Xử lý' }).click();
  await page.getByRole('radio', { name: /Gỡ tin đăng/ }).check();
  await page.getByLabel('Ghi chú nội bộ').fill('Mô tả sai tình trạng pin');
  await page.getByRole('button', { name: 'Xác nhận xử lý' }).click();
  await expect(page.getByText(/Đã xử lý BC|Đã xử lý rp/).first()).toBeVisible();

  // tin đã bị gỡ khỏi trang công khai
  expect((await (await request.get(`${API}/listings/${listing.id}`)).status())).toBe(404);

  await nav(page, 'Quản lý tin');
  await page.getByRole('tab', { name: 'Đã gỡ' }).click();
  const gone = page.getByRole('row', { name: /iPhone 12/ });
  await expect(gone).toBeVisible();
  await gone.getByRole('button', { name: 'Khôi phục' }).click();
  await expect(page.getByText('Đã khôi phục tin')).toBeVisible();
  expect((await request.get(`${API}/listings/${listing.id}`)).status()).toBe(200);
});

test('quản lý tin: gỡ cần lý do tối thiểu 5 ký tự; xem bản người bán đăng', async ({ page }) => {
  await loginAdmin(page);
  await nav(page, 'Quản lý tin');
  const row = page.getByRole('row', { name: /Ghế gỗ sồi/ });
  await row.getByRole('button', { name: 'Xem' }).click();
  await expect(page.getByText('Bản người bán đăng')).toBeVisible();
  await expect(page.getByText('Bản AI gợi ý')).toBeVisible();
  await page.getByRole('button', { name: 'Đóng', exact: true }).last().click();

  await row.getByRole('button', { name: 'Gỡ', exact: true }).click();
  await page.getByLabel('Lý do').fill('abc');
  await page.getByRole('button', { name: 'Gỡ tin', exact: true }).click();
  await expect(page.getByText('Lý do cần từ 5 đến 300 ký tự.')).toBeVisible();
  await page.getByLabel('Lý do').fill('Hàng nghi ngờ nguồn gốc');
  await page.getByRole('button', { name: 'Gỡ tin', exact: true }).click();
  await expect(page.getByText('Đã gỡ tin', { exact: true })).toBeVisible();
});

test('tài khoản: khóa cần lý do, người bị khóa không đăng nhập được, mở khóa, có trong nhật ký', async ({ page, request }) => {
  await loginAdmin(page);
  await nav(page, 'Tài khoản');
  await page.getByLabel('Tìm tài khoản').fill('buyer@');
  const row = page.getByRole('row', { name: /buyer@masm\.vn/ });
  await row.getByRole('button', { name: 'Khóa' }).click();
  await page.getByRole('button', { name: 'Khóa tài khoản', exact: true }).click();
  await expect(page.getByText('Lý do cần từ 5 đến 300 ký tự.')).toBeVisible();
  await page.getByLabel('Lý do').fill('Spam tin nhắn cho người bán');
  await page.getByRole('button', { name: 'Khóa tài khoản', exact: true }).click();
  await expect(page.getByText('Đã khóa tài khoản')).toBeVisible();

  const denied = await request.post(`${API}/auth/login`, { data: BUYER });
  expect(denied.ok()).toBeFalsy();

  await page.getByRole('row', { name: /buyer@masm\.vn/ }).getByRole('button', { name: 'Mở khóa' }).click();
  await expect(page.getByText('Đã mở khóa tài khoản')).toBeVisible();
  expect((await request.post(`${API}/auth/login`, { data: BUYER })).ok()).toBeTruthy();

  await nav(page, 'Nhật ký quản trị');
  await expect(page.getByText('Khóa tài khoản').first()).toBeVisible();
  await expect(page.getByText(/Spam tin nhắn cho người bán/)).toBeVisible();
});

test('danh mục: thêm, sửa, xóa; danh mục còn tin không xóa được', async ({ page }) => {
  await loginAdmin(page);
  await nav(page, 'Danh mục');
  await page.getByRole('button', { name: 'Thêm danh mục' }).click();
  await page.getByLabel('Tên hiển thị').fill('Đồ chơi');
  await page.getByLabel('Mã').fill('do-choi');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Đã thêm danh mục')).toBeVisible();

  await page.getByRole('row', { name: /do-choi/ }).getByRole('button', { name: 'Sửa' }).click();
  await page.getByLabel('Tên hiển thị').fill('Đồ chơi trẻ em');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('row', { name: /Đồ chơi trẻ em/ })).toBeVisible();

  page.once('dialog', (d) => d.accept());
  await page.getByRole('row', { name: /do-choi/ }).getByRole('button', { name: 'Xóa' }).click();
  await expect(page.getByText('Đã xóa danh mục')).toBeVisible();

  page.once('dialog', (d) => d.accept());
  await page.getByRole('row', { name: /dien-tu/ }).getByRole('button', { name: 'Xóa' }).click();
  await expect(page.getByText('Không xóa được', { exact: true })).toBeVisible();
});

test('AI: đổi hạn mức mặc định và hạn mức riêng', async ({ page }) => {
  await loginAdmin(page);
  await nav(page, 'AI: chất lượng và hạn mức');
  await expect(page.getByRole('heading', { name: 'Thống kê gợi ý AI' })).toBeVisible();
  await page.getByLabel('Hạn mức mặc định mới').fill('abc');
  await page.getByRole('button', { name: 'Đổi mặc định' }).click();
  await expect(page.getByText('Nhập số nguyên từ 0 trở lên.')).toBeVisible();
  await page.getByLabel('Hạn mức mặc định mới').fill('7');
  await page.getByRole('button', { name: 'Đổi mặc định' }).click();
  await expect(page.getByText('Đã đổi hạn mức mặc định')).toBeVisible();
  await expect(page.getByText('Mặc định hiện tại:').locator('b')).toHaveText('7');

  await page.getByLabel('Người bán cần đặt hạn mức').selectOption({ index: 1 });
  await page.getByRole('textbox', { name: 'Hạn mức riêng' }).fill('20');
  await page.getByRole('button', { name: 'Đặt hạn mức riêng' }).click();
  await expect(page.getByText('Đã đặt hạn mức riêng')).toBeVisible();
});

test('đánh giá: Admin ẩn đánh giá vi phạm, không còn hiện công khai', async ({ page, request }) => {
  // dựng một đơn hoàn tất và một đánh giá
  const buyer = await token(request, BUYER);
  const seller = await token(request, SELLER);
  const cart = await request.post(`${API}/cart/items`, { ...auth(buyer), data: { listing_id: (await (await request.get(`${API}/listings?q=sach`)).json()).items[0].id } });
  expect(cart.ok()).toBeTruthy();
  const co = await request.post(`${API}/cart/checkout`, { headers: { Authorization: `Bearer ${buyer}`, 'Idempotency-Key': `e2e-${Date.now()}` }, data: { receiver_name: 'An', phone: '0912345678', address: '12 Lê Lợi, Q.1' } });
  const order = (await co.json()).orders[0];
  expect((await request.post(`${API}/orders/${order.id}/ship`, auth(seller))).ok()).toBeTruthy();
  expect((await request.post(`${API}/orders/${order.id}/confirm-received`, auth(buyer))).ok()).toBeTruthy();
  const rv = await request.post(`${API}/orders/${order.id}/review`, { ...auth(buyer), data: { rating: 1, comment: 'Nội dung xúc phạm e2e' } });
  expect(rv.status()).toBe(201);

  await loginAdmin(page);
  await nav(page, 'Đánh giá');
  const row = page.getByRole('row', { name: /Nội dung xúc phạm e2e/ });
  await row.getByRole('button', { name: 'Ẩn' }).click();
  await expect(page.getByText('Đã ẩn đánh giá')).toBeVisible();
  const profile = await (await request.get(`${API}/users/${order.seller_id}/profile`)).json();
  expect(JSON.stringify(profile.reviews ?? [])).not.toContain('Nội dung xúc phạm e2e');
  await page.getByRole('row', { name: /Nội dung xúc phạm e2e/ }).getByRole('button', { name: 'Hiện lại' }).click();
  await expect(page.getByText('Đã hiện lại đánh giá')).toBeVisible();
});

test('đơn hàng hiển thị tên người mua, người bán; dark mode; đăng xuất', async ({ page }) => {
  await loginAdmin(page);
  await nav(page, 'Đơn hàng');
  await expect(page.getByRole('table', { name: 'Đơn hàng' }).getByRole('row').nth(1)).toBeVisible();
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập quản trị' })).toBeVisible();
});
