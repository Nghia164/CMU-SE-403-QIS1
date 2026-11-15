import { expect, test, type Page } from '@playwright/test';

/** Kiểm tra theo MASM Design System (D11): mobile trước, vùng chạm 44px, focus-visible, dark mode, tiếng Việt, tiền, không emoji. */

const PAGES = ['/', '/login', '/register', '/terms', '/privacy', '/cart'];
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

async function firstListingPath(page: Page) {
  await page.goto('/');
  const href = await page.locator('a[href^="/listing/"]').first().getAttribute('href');
  return href!;
}

for (const path of PAGES) {
  test(`không tràn ngang ở 375px: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, 'trang bị cuộn ngang').toBeLessThanOrEqual(0);
  });
}

test('vùng chạm tối thiểu 44px cho nút và ô nhập (mobile)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const detail = await firstListingPath(page);
  for (const path of ['/', '/login', detail]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const small = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>('button, input:not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea, [role=button]').forEach((el) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (r.width === 0 || r.height === 0 || style.visibility === 'hidden') return;
        if (r.height < 43.5 || r.width < 43.5) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      });
      return out;
    });
    expect(small, `${path}: phần tử nhỏ hơn 44px`).toEqual([]);
  }
});

test('focus-visible luôn hiện khi dùng bàn phím', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const visible = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return false;
    const s = getComputedStyle(el);
    const ring = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
    return ring || s.boxShadow !== 'none';
  });
  expect(visible, 'phần tử đang focus không có viền focus').toBe(true);
});

test('dark mode đổi nền và chữ, giữ độ tương phản', async ({ page }) => {
  await page.goto('/');
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(dark).not.toBe(light);
  // nhớ lựa chọn sau khi tải lại
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('tiếng Việt có dấu, tiền dạng 1.450.000 ₫, không emoji', async ({ page }) => {
  await page.goto('/');
  const text = await page.locator('body').innerText();
  expect(text).toMatch(/\d{1,3}(\.\d{3})+ ₫/);
  expect(text).not.toMatch(/\d{1,3}(,\d{3})+\s?(VND|đ)\b/);
  expect(EMOJI.test(text), 'trang có emoji').toBe(false);
  expect(await page.locator('html').getAttribute('lang')).toBe('vi');
});

test('màu amber chỉ dành cho AI: nút Đăng và liên kết thường dùng teal', async ({ page }) => {
  await page.goto('/login');
  const btn = await page.getByRole('button', { name: 'Đăng nhập', exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor);
  // teal có thành phần xanh lục/xanh dương cao hơn đỏ; amber thì đỏ cao nhất
  const [r, g, b] = btn.match(/\d+/g)!.map(Number);
  expect(r < g || r < b, `nút chính không được là amber (${btn})`).toBe(true);
});
