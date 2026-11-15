import { expect, test, type Page } from '@playwright/test';

const SELLER = { email: 'seller@masm.vn', password: 'Demo@12345' };
const BUYER = { email: 'buyer@masm.vn', password: 'Demo@12345' };

async function login(page: Page, who: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(who.email);
  await page.getByLabel('Mật khẩu').fill(who.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('link', { name: /Tài khoản/ })).toBeVisible();
}

async function openListing(page: Page, title: string) {
  await page.getByText(title).first().click();
  await page.waitForURL(/\/listing\//);
}

test.describe.configure({ mode: 'serial' });

test('duyệt và tìm kiếm không dấu, lọc giá, giữ bộ lọc @mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Đồ cũ, giá đúng, bán nhanh' })).toBeVisible();
  await expect(page.getByText('Xe đạp Asama 26 inch').first()).toBeVisible();

  // tìm không dấu
  await page.getByLabel('Tìm kiếm').fill('xe dap');
  await page.getByLabel('Tìm kiếm').press('Enter');
  await expect(page).toHaveURL(/q=xe\+dap|q=xe%20dap/);
  await expect(page.getByText('Xe đạp Asama 26 inch').first()).toBeVisible();
  await expect(page.getByText('iPhone 12')).toHaveCount(0);

  // không kết quả
  await page.getByLabel('Tìm kiếm').fill('zzzkhongco');
  await page.getByLabel('Tìm kiếm').press('Enter');
  await expect(page.getByText('Không có tin nào khớp')).toBeVisible();

  // lọc giá giữ trên URL
  await page.goto('/?min=5000000');
  await expect(page.getByText('iPhone 12').first()).toBeVisible();
  await expect(page.getByText('Xe đạp Asama')).toHaveCount(0);
});

test('chi tiết tin: metadata, tin tương tự, JSON-LD', async ({ page }) => {
  await page.goto('/');
  await openListing(page, 'Xe đạp Asama 26 inch');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Xe đạp Asama');
  await expect(page).toHaveTitle(/Xe đạp Asama.*MASM/);
  const ld = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(ld!).offers.priceCurrency).toBe('VND');
  await expect(page.getByRole('link', { name: 'Xem trang' })).toBeVisible();
});

test('đăng ký bắt buộc tick đồng ý điều khoản và xác nhận đủ 16 tuổi (không tick sẵn)', async ({ page }) => {
  await page.goto('/register');
  const box = page.getByRole('checkbox', { name: /Điều khoản sử dụng/ });
  const age = page.getByRole('checkbox', { name: /đủ 16 tuổi/ });
  await expect(box).not.toBeChecked();
  await expect(age).not.toBeChecked();
  await page.getByLabel('Tên hiển thị').fill('Người Mới');
  await page.getByLabel('Email').fill(`moi${Date.now()}@masm.vn`);
  await page.getByLabel('Mật khẩu').fill('Matkhau@123');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByText('Bạn cần đồng ý Điều khoản')).toBeVisible();
  await expect(page.getByText('Bạn cần xác nhận mình từ đủ 16 tuổi')).toBeVisible();
  await box.check();
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByText('Bạn cần xác nhận mình từ đủ 16 tuổi')).toBeVisible();
  await age.check();
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('link', { name: /Tài khoản/ })).toBeVisible();
});

test('quyền dữ liệu: tải bản sao dữ liệu và xóa tài khoản', async ({ page }) => {
  const email = `xoa${Date.now()}@masm.vn`;
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Người Sẽ Xóa');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('Matkhau@123');
  await page.getByRole('checkbox', { name: /Điều khoản sử dụng/ }).check();
  await page.getByRole('checkbox', { name: /đủ 16 tuổi/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('link', { name: /Tài khoản/ })).toBeVisible();

  await page.goto('/me');
  await expect(page.getByRole('heading', { name: 'Dữ liệu và quyền riêng tư' })).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải dữ liệu của tôi' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^masm-du-lieu-.*\.json$/);

  await page.getByRole('button', { name: 'Xóa tài khoản' }).click();
  await page.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();
  await expect(page.getByText('Nhập mật khẩu để xác nhận')).toBeVisible();
  await page.getByLabel('Mật khẩu hiện tại').last().fill('Matkhau@123');
  await page.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).first()).toBeVisible();

  // đăng nhập lại bằng tài khoản đã xóa phải thất bại
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('Matkhau@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByText('Email hoặc mật khẩu chưa đúng')).toBeVisible();
});

test('trang điều khoản và quyền riêng tư', async ({ page }) => {
  await page.goto('/terms');
  await expect(page.getByRole('heading', { name: 'Điều khoản sử dụng', level: 1 })).toBeVisible();
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('quyền riêng tư');
});

test('người mua: giỏ hàng, thanh toán giả lập, người bán giao, nhận hàng, đánh giá', async ({ browser }) => {
  const buyerCtx = await browser.newContext();
  const sellerCtx = await browser.newContext();
  const buyer = await buyerCtx.newPage();
  const seller = await sellerCtx.newPage();

  await login(buyer, BUYER);
  await buyer.goto('/');
  await openListing(buyer, 'Bộ sách Harry Potter');
  await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).click();
  await expect(buyer.getByText('Đã thêm vào giỏ hàng.')).toBeVisible();
  await buyer.goto('/cart');
  await expect(buyer.getByText('Bộ sách Harry Potter')).toBeVisible();
  await buyer.getByRole('link', { name: 'Tiến hành thanh toán' }).click();

  await buyer.getByLabel('Họ và tên').fill('Nguyễn Văn An');
  await buyer.getByLabel('Số điện thoại').fill('0912345678');
  await buyer.getByLabel('Địa chỉ').fill('12 Lê Lợi, P. Bến Nghé, Q.1');
  await buyer.getByRole('button', { name: /^Thanh toán/ }).click();
  await buyer.getByRole('button', { name: 'Xác nhận thanh toán' }).click();
  await expect(buyer).toHaveURL(/\/orders\/.+new=1/);
  await expect(buyer.getByText('Đã thanh toán').first()).toBeVisible();
  const orderUrl = buyer.url().split('?')[0];

  // tin đã bán
  await buyer.goto('/');
  await expect(buyer.getByText('Đã bán').first()).toBeVisible();

  // người bán nhận đơn và đánh dấu đang giao
  await login(seller, SELLER);
  await seller.goto('/my/orders');
  await seller.getByRole('button', { name: 'Đánh dấu đang giao' }).first().click();
  await expect(seller.getByText('Đang giao').first()).toBeVisible();

  // người mua xác nhận đã nhận và đánh giá
  await buyer.goto(orderUrl);
  await buyer.getByRole('button', { name: 'Đã nhận hàng' }).click();
  await expect(buyer.getByText('Hoàn tất').first()).toBeVisible();
  await buyer.getByLabel('Nhận xét (không bắt buộc)').fill('Giao nhanh, sách đúng mô tả.');
  await buyer.getByRole('button', { name: 'Gửi đánh giá' }).click();
  await expect(buyer.getByText('Giao nhanh, sách đúng mô tả.')).toBeVisible();

  await buyerCtx.close();
  await sellerCtx.close();
});

test('yêu thích, nhắn tin, báo cáo tin', async ({ page }) => {
  await login(page, BUYER);
  await page.goto('/');
  await openListing(page, 'iPhone 12');
  await page.getByRole('complementary').getByRole('button', { name: 'Lưu tin' }).click();
  await page.goto('/saved');
  await expect(page.getByText('iPhone 12').first()).toBeVisible();

  await openListing(page, 'iPhone 12');
  await page.getByRole('button', { name: 'Nhắn tin' }).click();
  await expect(page).toHaveURL(/\/messages\//);
  await page.getByLabel('Nhập tin nhắn').fill('Máy còn bảo hành không bạn?');
  await page.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByText('Máy còn bảo hành không bạn?')).toBeVisible();

  await page.goto('/');
  await openListing(page, 'iPhone 12');
  await page.getByRole('button', { name: 'Báo cáo tin đăng' }).click();
  await page.getByLabel('Lý do báo cáo').fill('Nghi ngờ hàng không đúng mô tả');
  await page.getByRole('button', { name: 'Gửi báo cáo' }).click();
  await expect(page.getByText('Cảm ơn bạn. Chúng tôi sẽ xem xét tin đăng này.')).toBeVisible();
});

test('người bán: đăng thủ công, nút Đăng khóa đến khi tick xác nhận, tin hiển thị ngay', async ({ page }) => {
  await login(page, SELLER);
  await page.goto('/sell');
  await page.getByText('Tự nhập thông tin, không dùng AI').click();
  await page.getByLabel('Tiêu đề').fill('Bàn học gỗ thông 120cm e2e');
  await page.getByLabel('Giá bán của bạn').fill('450000');
  await page.getByLabel('Mô tả').fill('Bàn còn chắc, có vài vết xước nhỏ.');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();

  const publish = page.getByRole('button', { name: /^Đăng/ }).last();
  await expect(publish).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(publish).toBeEnabled();
  await publish.click();
  await expect(page.getByText('Đã đăng tin!')).toBeVisible();

  await page.goto('/');
  await expect(page.getByText('Bàn học gỗ thông 120cm e2e').first()).toBeVisible(); // không qua duyệt
});

test('người bán: đăng bằng AI (job bất đồng bộ), sửa gợi ý rồi đăng', async ({ page }) => {
  // Môi trường dev chưa có R2: giả lập bước PUT lên URL đã ký
  await page.route('**/*?fake=1', (r) => r.fulfill({ status: 200, body: '' }));
  // ảnh phục vụ từ CDN giả: trả về PNG 1x1
  const px = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==', 'base64');
  await page.route('http://localhost:9000/fake-r2/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: px }));
  await login(page, SELLER);
  await page.goto('/sell');
  await expect(page.getByText(/Hôm nay bạn còn \d+\/\d+ lượt gợi ý AI/)).toBeVisible();

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==', 'base64');
  await page.locator('input[type=file]').setInputFiles({ name: 'xe.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Phân tích bằng AI' }).click();

  await expect(page.getByRole('button', { name: 'Xem gợi ý' })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Xem gợi ý' }).click();

  // gợi ý AI có nút Sửa và Tạo lại
  await expect(page.getByRole('button', { name: /Sửa/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Tạo lại/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();

  const publish = page.getByRole('button', { name: /^Đăng/ }).last();
  await expect(publish).toBeDisabled();
  await page.getByRole('checkbox').check();
  await publish.click();
  await expect(page.getByText('Đã đăng tin!')).toBeVisible();

  // ảnh đã tải lên đi theo tin: chi tiết hiện ảnh (cần backend chạy với MEDIA_BASE_URL=http://localhost:9000/fake-r2)
  await page.getByRole('link', { name: /Xem tin vừa đăng/ }).first().click();
  await expect(page.locator('img.detail-img')).toBeVisible();
  expect(await page.locator('img.detail-img').getAttribute('src')).toContain('http://localhost:9000/fake-r2/uploads/');
});

test('vai trò: người mua không vào được trang đăng tin; chưa đăng nhập được mời đăng nhập', async ({ page }) => {
  await page.goto('/orders');
  await expect(page.getByRole('heading', { name: 'Bạn cần đăng nhập' })).toBeVisible();
  await login(page, BUYER);
  await page.goto('/sell');
  await expect(page.getByRole('heading', { name: 'Chức năng dành cho người bán' })).toBeVisible();
});
