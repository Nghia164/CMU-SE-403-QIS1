import { expect, test } from '@playwright/test';

/** Mobile trước (DESIGN-SYSTEM): không tràn ngang ở 375px, vùng chạm 44px ở màn hình đăng nhập và menu. */
test('đăng nhập và tổng quan không tràn ngang ở 375px, nút đủ 44px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.getByLabel('Email').fill('admin@masm.vn');
  await page.getByLabel('Mật khẩu').fill('Admin@12345');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  const small = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>('header button, .menu-btn, input, select').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && (r.height < 43.5 || r.width < 43.5)) out.push(`${el.tagName} ${el.getAttribute('aria-label') ?? ''} ${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    return out;
  });
  expect(small).toEqual([]);

  await page.getByRole('button', { name: 'Mở menu' }).click();
  await expect(page.getByLabel('Điều hướng quản trị').getByRole('button', { name: 'Tài khoản' })).toBeVisible();
});
