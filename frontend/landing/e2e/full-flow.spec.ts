import { expect, test, type Page } from '@playwright/test';

// H2: luồng đầy đủ theo docs/TEST-PLAN.md mục 6, chạy liền một mạch trên web thật với backend thật (không dùng dữ liệu seed):
// đăng ký (tick điều khoản và tuổi) > tải ảnh > AI > sửa > đăng > tìm không dấu > nhắn tin > yêu thích > giỏ > thanh toán bấm hai lần
// > đang giao > đã nhận hàng > đánh giá > báo cáo > Admin gỡ kèm lý do > người bán nhận thông báo > Admin khôi phục > nhật ký quản trị.
// Cần backend (kèm AI Service) ở API_URL, tài khoản Admin ở ADMIN_EMAIL/ADMIN_PASSWORD, và web đã build.
const API = process.env.API_URL ?? 'http://127.0.0.1:8080/api/v1';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'admin@example.com', password: process.env.ADMIN_PASSWORD ?? 'Admin12345!x' };
const PW = 'Matkhau@2026';
const stamp = Date.now().toString(36);
const TITLE = `Xe đạp thể thao fullflow${stamp}`;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==', 'base64');

async function register(page: Page, name: string, email: string, role: 'seller' | 'buyer') {
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(PW);
  if (role === 'seller') await page.getByLabel(/Bạn muốn/).selectOption('seller');
  await page.getByRole('checkbox', { name: /Điều khoản sử dụng/ }).check();
  await page.getByRole('checkbox', { name: /đủ 16 tuổi/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('link', { name: /Tài khoản/ })).toBeVisible();
}

test('luồng đầy đủ người bán, hai người mua và Admin', async ({ browser, request }) => {
  test.setTimeout(240_000);
  const px = PNG;
  const ctx = async () => {
    const c = await browser.newContext();
    await c.route('**/*?fake=1', (r) => r.fulfill({ status: 200, body: '' })); // PUT ảnh lên R2 giả
    return { c, p: await c.newPage() };
  };
  void px;
  const s = await ctx(), b = await ctx(), b2 = await ctx();

  // 1. người bán đăng ký
  await register(s.p, 'Người Bán FF', `ff-seller-${stamp}@masm.test`, 'seller');

  // 2. tải ảnh, AI gợi ý, sửa tiêu đề và giá, tick xác nhận, đăng
  await s.p.goto('/sell');
  await s.p.locator('input[type=file]').setInputFiles([1, 2, 3].map((i) => ({ name: `xe${i}.png`, mimeType: 'image/png', buffer: PNG })));
  await s.p.getByRole('button', { name: 'Phân tích bằng AI' }).click();
  await expect(s.p.getByRole('button', { name: 'Xem gợi ý' })).toBeEnabled({ timeout: 60_000 });
  await s.p.getByRole('button', { name: 'Xem gợi ý' }).click();
  await expect(s.p.getByRole('button', { name: /Sửa/ }).first()).toBeVisible();
  await expect(s.p.getByRole('button', { name: /Tạo lại/ }).first()).toBeVisible();
  // AI Service chạy LLM giả nên không có giá đề xuất (không bịa số): người bán tự nhập giá, sửa tiêu đề rồi tiếp tục
  await s.p.getByRole('button', { name: /^Sửa/ }).first().click();
  await s.p.getByLabel('Tiêu đề').fill(TITLE);
  await s.p.getByLabel('Danh mục').selectOption({ label: 'Xe cộ' });
  await s.p.getByLabel('Giá bán của bạn').fill('1450000');
  await s.p.getByRole('button', { name: 'Tiếp tục' }).click();
  const publish = s.p.getByRole('button', { name: /^Đăng/ }).last();
  await expect(publish).toBeDisabled();
  await s.p.getByRole('checkbox').check();
  await publish.click();
  await expect(s.p.getByText('Đã đăng tin!')).toBeVisible();

  // 3. người mua tìm không dấu, mở chi tiết, nhắn tin, yêu thích, thêm giỏ
  await register(b.p, 'Người Mua FF', `ff-buyer-${stamp}@masm.test`, 'buyer');
  await b.p.goto(`/?q=${encodeURIComponent(`xe dap the thao fullflow${stamp}`)}`);
  await b.p.getByText(TITLE).first().click();
  await b.p.waitForURL(/\/listing\//);
  const listingUrl = b.p.url();
  await b.p.getByRole('complementary').getByRole('button', { name: 'Lưu tin' }).click();
  await b.p.getByRole('button', { name: 'Nhắn tin' }).click();
  await expect(b.p).toHaveURL(/\/messages\//);
  await b.p.getByLabel('Nhập tin nhắn').fill('Xe còn không bạn?');
  await b.p.getByRole('button', { name: 'Gửi' }).click();
  await expect(b.p.getByText('Xe còn không bạn?')).toBeVisible();
  await b.p.goto(listingUrl);
  await b.p.getByRole('button', { name: 'Thêm vào giỏ' }).click();
  await expect(b.p.getByText('Đã thêm vào giỏ hàng.')).toBeVisible();

  // 4. thanh toán, bấm hai lần liên tiếp: chỉ có một đơn
  await b.p.goto('/cart');
  await b.p.getByRole('link', { name: 'Tiến hành thanh toán' }).click();
  await b.p.getByLabel('Họ và tên').fill('Nguyễn Văn An');
  await b.p.getByLabel('Số điện thoại').fill('0912345678');
  await b.p.getByLabel('Địa chỉ').fill('12 Lê Lợi, Q.1');
  await b.p.getByRole('button', { name: /^Thanh toán/ }).click();
  const confirm = b.p.getByRole('button', { name: 'Xác nhận thanh toán' });
  await confirm.dblclick();
  await expect(b.p).toHaveURL(/\/orders\/.+new=1/);
  const orderUrl = b.p.url().split('?')[0];
  await b.p.goto('/orders');
  await expect(b.p.getByText(TITLE)).toHaveCount(1);

  // 5. người bán thấy đơn, chuyển đang giao; người mua nhận hàng và đánh giá 5 sao
  await s.p.goto('/my/orders');
  await s.p.getByRole('button', { name: 'Đánh dấu đang giao' }).first().click();
  await expect(s.p.getByText('Đang giao').first()).toBeVisible();
  await b.p.goto(orderUrl);
  await b.p.getByRole('button', { name: 'Đã nhận hàng' }).click();
  await expect(b.p.getByText('Hoàn tất').first()).toBeVisible();
  await b.p.getByLabel('Nhận xét (không bắt buộc)').fill('Xe đúng mô tả, giao nhanh.');
  await b.p.getByRole('button', { name: 'Gửi đánh giá' }).click();
  await expect(b.p.getByText('Xe đúng mô tả, giao nhanh.')).toBeVisible();

  // 6. người mua thứ hai báo cáo một tin khác của người bán; Admin gỡ kèm lý do
  const l2 = `Giày chạy bộ fullflow${stamp}`;
  await s.p.goto('/sell');
  await s.p.getByText('Tự nhập thông tin, không dùng AI').click();
  await s.p.getByLabel('Tiêu đề').fill(l2);
  await s.p.getByLabel('Giá bán của bạn').fill('300000');
  await s.p.getByLabel('Mô tả').fill('Giày còn tốt, dùng vài lần.');
  await s.p.getByRole('button', { name: 'Tiếp tục' }).click();
  await s.p.getByRole('checkbox').check();
  await s.p.getByRole('button', { name: /^Đăng/ }).last().click();
  await expect(s.p.getByText('Đã đăng tin!')).toBeVisible();

  await register(b2.p, 'Người Mua Hai', `ff-buyer2-${stamp}@masm.test`, 'buyer');
  await b2.p.goto(`/?q=${encodeURIComponent(`giay chay bo fullflow${stamp}`)}`);
  await b2.p.getByText(l2).first().click();
  await b2.p.waitForURL(/\/listing\//);
  const l2Id = b2.p.url().split('/listing/')[1];
  await b2.p.getByRole('button', { name: 'Báo cáo tin đăng' }).click();
  await b2.p.getByLabel('Lý do báo cáo').fill('Nghi ngờ hàng không đúng mô tả');
  await b2.p.getByRole('button', { name: 'Gửi báo cáo' }).click();
  await expect(b2.p.getByText('Cảm ơn bạn. Chúng tôi sẽ xem xét tin đăng này.')).toBeVisible();

  const login = await request.post(`${API}/auth/login`, { data: ADMIN, headers: { 'x-forwarded-for': '10.200.0.1' } });
  expect(login.status()).toBe(200);
  const adm = { Authorization: `Bearer ${(await login.json()).token}` };
  const reason = 'Mô tả sai sự thật so với hàng thật';
  const down = await request.post(`${API}/admin/listings/${l2Id}/takedown`, { headers: adm, data: { reason } });
  expect(down.status()).toBe(200);
  // Tin đã gỡ biến mất khỏi trang công khai ngay (trang chi tiết không dùng ISR, xem listing/[id]/page.tsx).
  expect((await request.get(`${API}/listings/${l2Id}`)).status()).toBe(404);
  await expect.poll(async () => { await b2.p.goto(`/listing/${l2Id}`); return (await b2.p.getByText(/không tìm thấy/i).count()) > 0; }, { timeout: 15_000, intervals: [1000] }).toBe(true);

  // người bán nhận thông báo kèm lý do (chuông thông báo)
  await s.p.goto('/');
  await s.p.getByRole('button', { name: /Thông báo/ }).click();
  await expect(s.p.getByText(reason, { exact: false }).first()).toBeVisible();
  const back = await request.post(`${API}/admin/listings/${l2Id}/restore`, { headers: adm });
  expect(back.status()).toBe(200);
  await expect.poll(async () => { await b2.p.goto(`/listing/${l2Id}`); return (await b2.p.getByText(l2).count()) > 0; }, { timeout: 15_000, intervals: [1000] }).toBe(true);

  // 7. nhật ký quản trị có đủ các hành động
  const logs = await (await request.get(`${API}/admin/audit-logs`, { headers: adm })).json();
  const text = JSON.stringify(logs.items);
  for (const a of ['listing.removed', 'listing.restored', 'listing.ai_job']) expect(text, `thiếu ${a} trong nhật ký`).toContain(a);

  for (const x of [s, b, b2]) await x.c.close();
});
