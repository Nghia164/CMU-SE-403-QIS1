import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// H8: trợ năng (axe-core, WCAG 2.1 A và AA), dark mode, kích thước màn hình. Chạy trên mọi project (Chromium, Firefox).
// Cần backend có dữ liệu demo (SEED_DEMO=true) và web đã build, như các e2e khác.

const PAGES = ['/', '/login', '/register', '/terms', '/privacy', '/cart'];
const WIDTHS = [360, 768, 1280, 1920];

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  await page.waitForTimeout(100);
}

async function scan(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return r.violations.map((v) => `${v.id} [${v.impact}] x${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
}

for (const theme of ['light', 'dark'] as const) {
  for (const path of PAGES) {
    test(`axe ${theme}: ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await setTheme(page, theme);
      const v = await scan(page);
      expect(v, v.join('\n')).toEqual([]);
    });
  }
  test(`axe ${theme}: chi tiết tin`, async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const href = await page.locator('a[href^="/listing/"]').first().getAttribute('href');
    expect(href, 'trang chủ không có liên kết tới tin').not.toBeNull();
    await page.goto(href!);
    await page.waitForLoadState('networkidle');
    await setTheme(page, theme);
    const v = await scan(page);
    expect(v, v.join('\n')).toEqual([]);
  });
}

for (const w of WIDTHS) {
  for (const path of ['/', '/register', '/cart']) {
    test(`không tràn ngang ở ${w}px: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `tràn ${over}px`).toBeLessThanOrEqual(0);
    });
  }
}

test('bàn phím: Tab đi qua được phần tử tương tác và có điểm focus nhìn thấy', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadow: cs.boxShadow !== 'none' };
  });
  expect(first, 'Tab đầu tiên không đưa focus vào phần tử nào').not.toBeNull();
  expect(first!.outline || first!.shadow, 'focus không có viền hay bóng nhìn thấy').toBe(true);
});

test('trang có landmark, ngôn ngữ và tiêu đề', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(await page.getAttribute('html', 'lang')).toMatch(/^vi/);
  expect(await page.title()).not.toEqual('');
  expect(await page.locator('main, [role=main]').count()).toBeGreaterThan(0);
  expect(await page.locator('h1').count()).toBe(1);
});

test('tôn trọng prefers-reduced-motion', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const dur = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('button, a')).slice(0, 20);
    return Math.max(0, ...els.map((e) => parseFloat(getComputedStyle(e).transitionDuration) || 0));
  });
  expect(dur, 'còn hiệu ứng chuyển động khi người dùng yêu cầu giảm').toBeLessThanOrEqual(0.2);
  await ctx.close();
});
