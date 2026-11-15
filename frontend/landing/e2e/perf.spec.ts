import { expect, test } from '@playwright/test';

/**
 * QA-P3: LCP ≤ 2 giây trên 4G. Giả lập mạng 4G nhanh (1,6 Mbps xuống, 150 ms trễ) và CPU chậm 4 lần qua Chrome DevTools Protocol.
 * Chạy trên bản build production (next start), backend cục bộ. Số đo trên máy dev chỉ để phát hiện hồi quy, không thay cho đo trên môi trường thật.
 */
async function lcp(page: import('@playwright/test').Page, path: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    (window as unknown as { __lcp: number }).__lcp = 0;
    new PerformanceObserver((list) => {
      const e = list.getEntries().at(-1);
      if (e) (window as unknown as { __lcp: number }).__lcp = e.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  return page.evaluate(() => (window as unknown as { __lcp: number }).__lcp);
}

test('LCP trang chủ ≤ 2 giây trên 4G giả lập', async ({ page }) => {
  const v = await lcp(page, '/');
  console.log(`LCP trang chủ: ${Math.round(v)} ms`);
  expect(v).toBeGreaterThan(0);
  expect(v).toBeLessThanOrEqual(2000);
});

test('LCP trang chi tiết tin ≤ 2 giây trên 4G giả lập', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('a[href^="/listing/"]').first().getAttribute('href');
  const v = await lcp(await page.context().newPage(), href!);
  console.log(`LCP trang chi tiết: ${Math.round(v)} ms`);
  expect(v).toBeGreaterThan(0);
  expect(v).toBeLessThanOrEqual(2000);
});
