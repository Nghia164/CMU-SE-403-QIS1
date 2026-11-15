// Kiểm thử tải (H3) bằng Node thuần, không cần công cụ ngoài (k6 vẫn là lựa chọn ở infra/loadtest/search.js).
//   node infra/loadtest/load.mjs seed   [n=5000]            tạo n tin qua API (người bán riêng)
//   node infra/loadtest/load.mjs search [vus=200] [sec=120] QA-P2: người dùng ảo tìm kiếm liên tục
//   node infra/loadtest/load.mjs ai     [sellers=50]        QA-P1: người bán tạo job AI cùng lúc, đo tới SUCCEEDED
//   node infra/loadtest/load.mjs buy    [buyers=20]         QA-A3: nhiều người cùng thanh toán một tin
// BASE mặc định http://127.0.0.1:8080 (backend, bỏ qua giới hạn 20 yêu cầu/giây/IP của Nginx; giới hạn đó kiểm riêng ở QA-SE1).
// Không bao giờ chạy trên Supabase production.
const BASE = process.env.BASE ?? 'http://127.0.0.1:8080';
const API = BASE + '/api/v1';
const TERMS = process.env.TERMS ?? '0.1';
let ipCounter = 1;
const fakeIp = () => `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter++ & 255}`;

async function call(method, path, { token, body, headers = {}, ip } = {}) {
  const t0 = performance.now();
  let res, data = null;
  try {
    res = await fetch(API + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...(ip ? { 'x-forwarded-for': ip } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    try { data = JSON.parse(text); } catch { data = text; }
  } catch (e) {
    return { status: 0, ms: performance.now() - t0, data: String(e) };
  }
  return { status: res.status, ms: performance.now() - t0, data };
}

async function newUser(role, prefix) {
  const email = `${prefix}${Date.now()}${Math.floor(Math.random() * 1e6)}@load.test`;
  const r = await call('POST', '/auth/register', { ip: fakeIp(), body: { name: 'Nguoi Thu Tai', email, password: 'Matkhau@123', role, terms_version: TERMS, age_confirmed: true } });
  if (r.status !== 201) throw new Error('register ' + r.status + ' ' + JSON.stringify(r.data));
  return { token: r.data.token, id: r.data.user.id, email };
}

const pct = (a, p) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] : NaN);
const fmt = (n) => (Number.isFinite(n) ? n.toFixed(0) : '-');
async function pool(n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, 1e9) }, async () => { for (;;) { const k = i++; if (k >= n) return; out[k] = await fn(k); } }));
  return out;
}

const WORDS = ['Xe đạp', 'Điện thoại', 'Laptop', 'Bàn học', 'Tủ lạnh', 'Máy giặt', 'Guitar', 'Nồi chiên', 'Giày', 'Áo khoác', 'Sách', 'Tai nghe', 'Bàn phím', 'Màn hình', 'Máy ảnh'];
const ADJ = ['cũ', 'như mới', 'giá rẻ', 'chính hãng', 'còn bảo hành', 'ít dùng', 'nhập khẩu'];
const CATS = ['xe', 'dien-tu', 'nha', 'khac'];
const CONDS = ['Mới', 'Như mới', 'Tốt', 'Khá'];

async function seed(n) {
  const sellers = await pool(25, () => newUser('seller', 'seed'));
  let ok = 0, bad = 0;
  const t0 = performance.now();
  await pool(n, async (k) => {
    const s = sellers[k % sellers.length];
    const title = `${WORDS[k % WORDS.length]} ${ADJ[(k >> 2) % ADJ.length]} mã ${k}`;
    const r = await call('POST', '/listings', { token: s.token, body: { title, description: `Mô tả cho ${title}, còn hoạt động tốt.`, price: 100000 + (k % 400) * 50000, condition: CONDS[k % 4], category: CATS[k % 4], location: 'Hà Nội', confirmed: true } });
    r.status === 201 ? ok++ : bad++;
  });
  console.log(`seed: ${ok} tin tạo được, ${bad} lỗi, ${((performance.now() - t0) / 1000).toFixed(1)} giây`);
}

async function search(vus, sec) {
  const queries = [
    'q=xe+dap', 'q=xe+đạp', 'q=dien+thoai', 'q=điện+thoại', 'q=laptop', 'q=ban+hoc', 'q=tu+lanh', 'q=may+giat', 'q=guitar', 'q=noi+chien',
    'cat=xe', 'cat=dien-tu&sort=price_asc', 'cat=nha&sort=price_desc', 'q=giay&condition=T%E1%BB%91t', 'q=sach&price_min=100000&price_max=2000000',
    'q=tai+nghe&page=2', 'q=man+hinh&page=3', 'sort=price_asc&page=5', 'q=may+anh', 'q=ao+khoac&sort=newest',
  ];
  const lat = [], errs = {}; let n = 0, cacheHit = 0;
  const end = Date.now() + sec * 1000;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: vus }, async (_, v) => {
    while (Date.now() < end) {
      // DISTINCT=1: truy vấn không lặp lại để bỏ qua cache phản hồi 30 giây và đo thẳng truy vấn CSDL
      const q = process.env.DISTINCT ? `q=${encodeURIComponent(WORDS[Math.floor(Math.random() * WORDS.length)].toLowerCase())}&price_min=${Math.floor(Math.random() * 200) * 1000}&price_max=${3000000 + Math.floor(Math.random() * 1e6)}&page=${1 + Math.floor(Math.random() * 10)}&sort=${['newest', 'price_asc', 'price_desc'][Math.floor(Math.random() * 3)]}` : queries[Math.floor(Math.random() * queries.length)];
      const r = await call('GET', '/listings?' + q, { headers: { 'x-forwarded-for': `10.9.${v >> 8}.${v & 255}` } });
      n++; lat.push(r.ms);
      if (r.status !== 200) errs[r.status] = (errs[r.status] ?? 0) + 1;
      await new Promise((r2) => setTimeout(r2, 100 + Math.random() * 400)); // thời gian suy nghĩ của người dùng
    }
  }));
  const el = (performance.now() - t0) / 1000;
  const bad = Object.values(errs).reduce((a, b) => a + b, 0);
  console.log(`search: ${vus} người dùng ảo, ${sec}s, ${n} yêu cầu (${(n / el).toFixed(0)}/s)`);
  console.log(`  độ trễ ms: p50=${fmt(pct(lat, 50))} p90=${fmt(pct(lat, 90))} p95=${fmt(pct(lat, 95))} p99=${fmt(pct(lat, 99))} max=${fmt(lat.reduce((m, x) => Math.max(m, x), 0))}`);
  console.log(`  lỗi: ${bad} (${((100 * bad) / n).toFixed(2)}%) ${JSON.stringify(errs)}`);
  console.log(`  tiêu chí QA-P2: p95 <= 500 ms và lỗi < 1% => ${pct(lat, 95) <= 500 && bad / n < 0.01 ? 'ĐẠT' : 'KHÔNG ĐẠT'}`);
}

async function ai(n) {
  const sellers = await pool(n, () => newUser('seller', 'ai'));
  const keys = (u) => [1, 2, 3].map((i) => `uploads/${u.id}/load${i}.jpg`);
  const t0 = performance.now();
  const results = await pool(n, async (k) => {
    const u = sellers[k];
    const a = performance.now();
    const r = await call('POST', '/ai/jobs', { token: u.token, body: { image_keys: keys(u), hint: 'Xe đạp thể thao cũ' } });
    const created = performance.now() - a;
    if (r.status !== 202) return { created, status: 'create_' + r.status };
    const id = r.data.job_id; let last = null; const steps = new Set();
    for (let i = 0; i < 400; i++) {
      const j = await call('GET', '/ai/jobs/' + id, { token: u.token });
      last = j.data; (last.steps ?? []).forEach((s) => steps.add(s.label + ':' + s.status));
      if (['SUCCEEDED', 'FAILED'].includes(last.status)) break;
      await new Promise((r2) => setTimeout(r2, 500));
    }
    return { created, total: performance.now() - a, status: last?.status ?? 'timeout', err: last?.error, steps: steps.size };
  });
  const created = results.map((r) => r.created), totals = results.filter((r) => r.total).map((r) => r.total);
  const by = {}; results.forEach((r) => (by[r.status] = (by[r.status] ?? 0) + 1));
  console.log(`ai: ${n} người bán tạo job cùng lúc (3 ảnh mỗi người), tổng ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`  trạng thái: ${JSON.stringify(by)}`);
  console.log(`  thời gian trả job_id ms: p50=${fmt(pct(created, 50))} p95=${fmt(pct(created, 95))}  (QA-P1: p95 <= 1000 => ${pct(created, 95) <= 1000 ? 'ĐẠT' : 'KHÔNG ĐẠT'})`);
  console.log(`  thời gian tới kết thúc ms: p50=${fmt(pct(totals, 50))} p90=${fmt(pct(totals, 90))} max=${fmt(totals.reduce((m, x) => Math.max(m, x), 0))}  (QA-P1: p90 <= 30000 => ${pct(totals, 90) <= 30000 ? 'ĐẠT' : 'KHÔNG ĐẠT'})`);
  const sample = results.find((r) => r.status === 'FAILED');
  if (sample) console.log('  ví dụ job lỗi:', sample.err);
}

async function buy(n) {
  const seller = await newUser('seller', 'sell');
  const l = await call('POST', '/listings', { token: seller.token, body: { title: 'Tin có hai mươi người tranh mua', description: 'x', price: 700000, condition: 'Tốt', category: 'xe', confirmed: true } });
  const lid = l.data.id;
  const buyers = await pool(n, () => newUser('buyer', 'buy'));
  await pool(n, (k) => call('POST', '/cart/items', { token: buyers[k].token, body: { listing_id: lid } }));
  const t0 = performance.now();
  const res = await Promise.all(buyers.map((b, k) => call('POST', '/cart/checkout', { token: b.token, headers: { 'idempotency-key': 'race-' + k + '-' + Date.now() }, body: { receiver_name: 'A', phone: '0912345678', address: '1 B' } })));
  const wins = res.filter((r) => r.status === 201 && (r.data.orders ?? []).length === 1).length;
  const skipped = res.filter((r) => r.status === 201 && (r.data.orders ?? []).length === 0 && (r.data.skipped ?? []).length > 0).length;
  const other = res.filter((r) => !(r.status === 201)).map((r) => r.status);
  console.log(`buy: ${n} người thanh toán cùng một tin trong ${(performance.now() - t0).toFixed(0)} ms`);
  console.log(`  có đơn: ${wins}, bị bỏ qua (skipped): ${skipped}, phản hồi khác: ${JSON.stringify(other)}`);
  const orders = await call('GET', '/admin/orders', { token: process.env.ADMIN_TOKEN });
  if (orders.status === 200) console.log(`  đơn của tin này trong CSDL: ${(orders.data.items ?? []).filter((o) => o.listing_id === lid).length}`);
  console.log(`  tiêu chí QA-A3: đúng 1 đơn, tin bán đúng 1 lần => ${wins === 1 ? 'ĐẠT' : 'KHÔNG ĐẠT'}`);
}

const [cmd, a, b] = process.argv.slice(2);
const run = { seed: () => seed(+a || 5000), search: () => search(+a || 200, +b || 120), ai: () => ai(+a || 50), buy: () => buy(+a || 20) }[cmd];
if (!run) { console.error('dùng: seed | search | ai | buy'); process.exit(2); }
await run();
