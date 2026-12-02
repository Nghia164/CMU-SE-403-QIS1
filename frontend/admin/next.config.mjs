import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const api = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
// API trỏ về máy dev thì cho phép mọi cổng localhost (R2 giả ở :9000 khi chạy e2e); trên domain thật thì không.
const localApi = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(api);

// CSP (G8; R2 để trình duyệt PUT ảnh qua presigned URL): token phiên nằm trong localStorage nên giới hạn nơi trang được gửi dữ liệu tới (connect-src chỉ API của MASM),
// chặn nhúng khung (frame-ancestors), plugin (object-src) và đổi base URI. script-src còn 'unsafe-inline' vì Next chèn
// script inline; chuyển sang nonce là việc sau. Chế độ dev cần 'unsafe-eval' cho React nên chỉ siết ở production.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${localApi ? ' http://localhost:*' : ''}`,
  "font-src 'self' data:",
  `connect-src 'self' ${api} https://*.r2.cloudflarestorage.com${isProd && !localApi ? '' : ' ws: http://localhost:*'}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Cho phép biên dịch component của MASM Design System nằm ngoài thư mục app (../design-system)
  experimental: { externalDir: true },
  // Next 16 dùng Turbopack: gốc phải bao cả ../design-system và ../api-client thì alias @ds mới phân giải được.
  // api-client nằm ngoài thư mục app và không có node_modules khi build trên Vercel (chỉ cài phụ thuộc của app), nên chỉ đường cho openapi-fetch.
  turbopack: { root: path.join(here, '..'), resolveAlias: { 'openapi-fetch': './node_modules/openapi-fetch' } },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
    ];
  },
};

export default nextConfig;
