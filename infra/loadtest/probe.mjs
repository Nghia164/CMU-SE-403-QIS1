// Thăm dò sức khỏe chức năng khi tiêm lỗi (H4): chạy một lượt các thao tác chính và in mã phản hồi.
//   node infra/loadtest/probe.mjs <nhãn>
// Mỗi thao tác là một "chức năng" của chợ; kết quả cho thấy chức năng nào còn chạy khi một thành phần bị tắt.
const BASE = process.env.BASE ?? 'http://127.0.0.1:8080';
const API = BASE + '/api/v1';
let n = 1;
const ip = () => `10.88.${(n >> 8) & 255}.${n++ & 255}`;
async function call(method, path, { token, body, headers } = {}) {
  const t0 = performance.now();
  try {
    const r = await fetch(API + path, {
      method, signal: AbortSignal.timeout(70000),
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip(), ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
    return { s: r.status, d, ms: Math.round(performance.now() - t0), h: r.headers };
  } catch (e) { return { s: 0, d: String(e.cause ?? e), ms: Math.round(performance.now() - t0), h: new Headers() }; }
}
const label = process.argv[2] ?? '';
const out = [];
const rec = (name, r, note = '') => out.push({ name, status: r.s, ms: r.ms, note: note || (r.s >= 400 || r.s === 0 ? (r.d?.error?.code ?? String(r.d).slice(0, 60)) : '') });

const mk = async (role, p) => {
  const r = await call('POST', '/auth/register', { body: { name: 'Tester', email: `${p}${Date.now()}${Math.random().toString(36).slice(2, 6)}@probe.test`, password: 'Matkhau@123', role, terms_version: '0.1', age_confirmed: true } });
  return r.s === 201 ? { token: r.d.token, id: r.d.user.id } : null;
};
const email = (p) => `${p}${Date.now()}${Math.random().toString(36).slice(2, 6)}@probe.test`;

const health = await fetch(BASE + '/healthz').then((r) => r.status).catch(() => 0);
out.push({ name: 'GET /healthz', status: health, ms: 0, note: '' });
rec('tìm kiếm (công khai)', await call('GET', '/listings?q=xe+dap'));
const list = await call('GET', '/listings');
const lid = list.d?.items?.[0]?.id;
rec('chi tiết tin', lid ? await call('GET', '/listings/' + lid) : { s: 0, d: 'không có tin' });
const lg = await call('POST', '/auth/login', { body: { email: 'khong-ton-tai@probe.test', password: 'x' } });
rec('đăng nhập (kỳ vọng 401 vì sai thông tin)', lg);
const seller = await mk('seller', 'sl'), buyer = await mk('buyer', 'by');
out.push({ name: 'đăng ký người bán + người mua', status: seller && buyer ? 201 : 0, ms: 0, note: '' });
if (seller) {
  rec('đăng tin thủ công', await call('POST', '/listings', { token: seller.token, body: { title: 'Tin thăm dò ' + label, description: 'x', price: 100000, condition: 'Tốt', category: 'xe', confirmed: true } }));
  const q0 = await call('GET', '/me/ai-quota', { token: seller.token });
  const j = await call('POST', '/ai/jobs', { token: seller.token, body: { image_keys: [1, 2, 3].map((i) => `uploads/${seller.id}/p${i}.jpg`), hint: 'Xe đạp' } });
  rec('tạo job AI', j);
  let last = null;
  if (j.s === 202) {
    for (let i = 0; i < 80; i++) { const g = await call('GET', '/ai/jobs/' + j.d.job_id, { token: seller.token }); last = g.d; if (['SUCCEEDED', 'FAILED'].includes(last.status)) break; await new Promise((r) => setTimeout(r, 1000)); }
    out.push({ name: '  job AI kết thúc', status: 200, ms: 0, note: `${last?.status} ${last?.error ?? ''} bước lỗi: ${(last?.steps ?? []).filter((s) => s.status === 'error').map((s) => s.label).join(',') || '-'}` });
  }
  const q1 = await call('GET', '/me/ai-quota', { token: seller.token });
  out.push({ name: '  lượt AI trước/sau', status: 200, ms: 0, note: `đã dùng ${q0.d?.used} -> ${q1.d?.used}` });
}
if (seller && buyer) {
  const l = await call('POST', '/listings', { token: seller.token, body: { title: 'Tin để mua thăm dò ' + label, description: 'x', price: 100000, condition: 'Tốt', category: 'xe', confirmed: true } });
  if (l.s === 201) {
    rec('thêm giỏ', await call('POST', '/cart/items', { token: buyer.token, body: { listing_id: l.d.id } }));
    rec('thanh toán giả lập', await call('POST', '/cart/checkout', { token: buyer.token, headers: { 'idempotency-key': 'probe-' + label + Date.now() }, body: { receiver_name: 'A', phone: '0912345678', address: '1 B' } }));
  }
  rec('thông báo của người bán', await call('GET', '/notifications', { token: seller.token }));
}
console.log(`== ${label}`);
for (const o of out) console.log(`${String(o.status).padStart(3)}  ${String(o.ms).padStart(5)}ms  ${o.name}${o.note ? '   [' + o.note + ']' : ''}`);
