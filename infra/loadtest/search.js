// Kiểm thử tải tìm kiếm cho QA-P2: 200 người dùng đồng thời, p95 <= 500 ms, lỗi < 1%.
// Chạy: k6 run -e BASE_URL=https://api.example.com infra/loadtest/search.js
// Chuẩn bị: staging có Postgres + Redis thật và ít nhất 5.000 tin (docs/LOAD-TEST.md). Không chạy trên production hay Supabase thật.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const hit = new Rate('cache_hit');
const search = new Trend('search_ms', true);

export const options = {
  scenarios: {
    search: { executor: 'ramping-vus', startVUs: 10, stages: [{ duration: '1m', target: 200 }, { duration: '3m', target: 200 }, { duration: '30s', target: 0 }] },
  },
  thresholds: {
    'http_req_duration{kind:search}': ['p(95)<500'], // QA-P2
    http_req_failed: ['rate<0.01'],
  },
};

// Truy vấn phổ biến, có và không có dấu, có lọc, sắp xếp và phân trang.
const QUERIES = [
  '', '?q=xe+dap', '?q=xe+đạp', '?q=iphone', '?q=iphone+12', '?q=may+anh', '?q=máy+ảnh', '?cat=dien-tu', '?cat=xe&sort=price_asc',
  '?cat=nha&sort=price_desc', '?q=ban+hoc&page=1&page_size=24', '?q=ban+hoc&page=2&page_size=24', '?sort=newest&page=1&page_size=24',
  '?q=sach', '?q=guitar', '?cat=thoi-trang&page=1&page_size=24', '?q=laptop&sort=price_asc', '?q=tu+lanh', '?q=giay', '?q=ao+khoac',
];

export default function () {
  const q = QUERIES[Math.floor(Math.random() * QUERIES.length)];
  const r = http.get(`${BASE}/api/v1/listings${q}`, { tags: { kind: 'search' } });
  check(r, { '200': (x) => x.status === 200, 'có items': (x) => Array.isArray(x.json('items')) });
  search.add(r.timings.duration);
  hit.add(r.headers['X-Cache'] === 'HIT');
  sleep(Math.random() * 1.5 + 0.5); // người dùng thật không bắn liên tục
}
