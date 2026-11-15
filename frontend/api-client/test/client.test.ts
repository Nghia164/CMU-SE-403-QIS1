import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, createApiClient, formatVND, memoryTokenStore, unwrap } from "../src/index.ts";

type Handler = (req: Request) => Response | Promise<Response>;

function fakeServer(handler: Handler) {
  const calls: Request[] = [];
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init);
    calls.push(req);
    return handler(req);
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

const BASE = "http://api.test/api/v1";
const path = (r: Request) => new URL(r.url).pathname.replace("/api/v1", "");

test("gắn Bearer token", async () => {
  const s = fakeServer(() => json(200, { id: "u1", name: "A", email: "a@x", role: "buyer", status: "active" }));
  const api = createApiClient({ baseUrl: BASE, tokens: memoryTokenStore({ token: "t1", refresh_token: "r1" }), fetch: s.fetch });
  unwrap(await api.GET("/me"));
  assert.equal(s.calls[0].headers.get("Authorization"), "Bearer t1");
});

test("401 thì làm mới phiên một lần rồi gửi lại, kể cả khi nhiều yêu cầu song song", async () => {
  let refreshes = 0;
  const s = fakeServer(async (req) => {
    if (path(req) === "/auth/refresh") {
      refreshes++;
      assert.deepEqual(await req.json(), { refresh_token: "r1" });
      return json(200, { token: "t2", refresh_token: "r2", user: {} });
    }
    if (req.headers.get("Authorization") !== "Bearer t2") return json(401, { error: { code: "unauthorized", message: "Hết phiên" } });
    if (req.method === "POST") return json(201, { id: "m1", body: (await req.json()).body });
    return json(200, { items: [], unread: 0 });
  });
  const store = memoryTokenStore({ token: "t1", refresh_token: "r1" });
  const api = createApiClient({ baseUrl: BASE, tokens: store, fetch: s.fetch });
  const [a, b, m] = await Promise.all([
    api.GET("/notifications"),
    api.GET("/notifications"),
    api.POST("/conversations/{id}/messages", { params: { path: { id: "c1" } }, body: { body: "Còn hàng không?" } }),
  ]);
  assert.equal(a.response.status, 200);
  assert.equal(b.response.status, 200);
  assert.equal(unwrap(m).body, "Còn hàng không?", "body POST phải được gửi lại nguyên vẹn");
  assert.equal(refreshes, 1);
  assert.deepEqual(await store.get(), { token: "t2", refresh_token: "r2" });
});

test("không làm mới được thì xóa token và báo hết phiên", async () => {
  let expired = 0;
  const s = fakeServer((req) => (path(req) === "/auth/refresh" ? json(401, { error: { code: "invalid_token", message: "x" } }) : json(401, {})));
  const store = memoryTokenStore({ token: "t1", refresh_token: "r1" });
  const api = createApiClient({ baseUrl: BASE, tokens: store, fetch: s.fetch, onSessionExpired: () => expired++ });
  const r = await api.GET("/me");
  assert.equal(r.response.status, 401);
  assert.equal(expired, 1);
  assert.equal(await store.get(), null);
});

test("sai mật khẩu không kích hoạt làm mới phiên", async () => {
  const s = fakeServer(() => json(401, { error: { code: "bad_credentials", message: "Email hoặc mật khẩu không đúng.", request_id: "rq1" } }));
  const api = createApiClient({ baseUrl: BASE, tokens: memoryTokenStore(), fetch: s.fetch });
  await assert.rejects(api.login("a@x", "sai"), (e: unknown) => {
    assert.ok(e instanceof ApiError);
    assert.equal(e.code, "bad_credentials");
    assert.equal(e.requestId, "rq1");
    return true;
  });
  assert.equal(s.calls.length, 1);
});

test("unwrap giữ trường phụ của lỗi (hết lượt AI)", async () => {
  const s = fakeServer(() =>
    json(429, { error: { code: "ai_quota_exceeded", message: "Bạn đã dùng hết lượt gợi ý hôm nay." }, limit: 10, resets_at: "2026-11-11T00:00:00+07:00" }),
  );
  const api = createApiClient({ baseUrl: BASE, tokens: memoryTokenStore({ token: "t", refresh_token: "r" }), fetch: s.fetch });
  try {
    unwrap(await api.POST("/ai/jobs", { body: { image_keys: ["uploads/u/a.jpg"] } }));
    assert.fail("phải ném lỗi");
  } catch (e) {
    assert.ok(e instanceof ApiError);
    assert.equal(e.status, 429);
    assert.equal(e.extra.limit, 10);
  }
});

test("định dạng tiền", () => {
  assert.equal(formatVND(1450000).replace(/ /g, " "), "1.450.000 ₫");
});
