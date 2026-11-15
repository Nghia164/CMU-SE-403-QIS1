import assert from "node:assert/strict";
import { test } from "node:test";
import { dateTime, fmtNum, isPhone, parseNum, timeAgo, vnd } from "../src/format.ts";
import {
  MAX_BYTES, checkPhoto, draftToWizard, emptyWizard, linkToRoute, parseHashtags, parseWizard, validateListing,
} from "../src/sell.ts";

test("giá hiển thị theo chuẩn 1.450.000 ₫", () => {
  assert.equal(vnd(1450000), "1.450.000 ₫");
  assert.equal(vnd(0), "0 ₫");
  assert.equal(vnd(999), "999 ₫");
  assert.equal(vnd(12000000), "12.000.000 ₫");
  assert.equal(fmtNum(0), "");
  assert.equal(fmtNum(2500000), "2.500.000");
});

test("ô nhập giá bỏ ký tự không phải số", () => {
  assert.equal(parseNum("1.450.000 ₫"), 1450000);
  assert.equal(parseNum(""), 0);
  assert.equal(parseNum("abc"), 0);
});

test("thời gian tương đối", () => {
  const now = new Date("2026-11-14T12:00:00Z").getTime();
  assert.equal(timeAgo("2026-11-14T11:59:30Z", now), "Vừa xong");
  assert.equal(timeAgo("2026-11-14T11:15:00Z", now), "45 phút trước");
  assert.equal(timeAgo("2026-11-14T09:00:00Z", now), "3 giờ trước");
  assert.equal(timeAgo("2026-11-13T09:00:00Z", now), "Hôm qua");
  assert.equal(timeAgo("2026-11-10T09:00:00Z", now), "4 ngày trước");
  assert.equal(timeAgo(undefined, now), "");
  assert.match(dateTime("2026-11-08T09:15:00"), /^09:15 · 08\/11\/2026$/);
});

test("số điện thoại Việt Nam", () => {
  assert.ok(isPhone("0912345678"));
  assert.ok(isPhone("+84 912 345 678"));
  assert.ok(!isPhone("12345"));
  assert.ok(!isPhone("0912abc678"));
});

test("kiểm tra ảnh: loại và dung lượng", () => {
  assert.equal(checkPhoto({ uri: "x", mimeType: "image/jpeg", fileSize: 1000 }), null);
  assert.match(checkPhoto({ uri: "x", mimeType: "image/gif", fileName: "a.gif" })!, /không phải ảnh JPG, PNG hoặc WebP/);
  assert.match(checkPhoto({ uri: "x", mimeType: null })!, /không phải ảnh/);
  assert.match(checkPhoto({ uri: "x", mimeType: "image/png", fileSize: MAX_BYTES + 1 })!, /5 MB/);
  assert.equal(checkPhoto({ uri: "x", mimeType: "image/png", fileSize: MAX_BYTES }), null);
  assert.equal(checkPhoto({ uri: "x", mimeType: "image/webp" }), null); // chưa biết dung lượng: để backend kiểm tra
});

test("hashtag: chỉ giữ từ bắt đầu bằng #, tối đa 10", () => {
  assert.deepEqual(parseHashtags("#may-anh  cu #sale\n#a"), ["#may-anh", "#sale", "#a"]);
  assert.deepEqual(parseHashtags("#"), []);
  assert.equal(parseHashtags(Array.from({ length: 15 }, (_, i) => `#t${i}`).join(" ")).length, 10);
});

test("form đăng tin theo quy tắc backend", () => {
  const ok = { title: "Máy ảnh Canon 90D", desc: "", price: 1000, category: "may-anh", location: "", confirmed: true };
  assert.deepEqual(validateListing(ok), {});
  assert.ok(validateListing({ ...ok, title: "abc" }).title);
  assert.ok(validateListing({ ...ok, title: "x".repeat(121) }).title);
  assert.ok(validateListing({ ...ok, desc: "x".repeat(2001) }).desc);
  assert.ok(validateListing({ ...ok, price: 0 }).price);
  assert.ok(validateListing({ ...ok, price: 1_000_000_001 }).price);
  assert.ok(validateListing({ ...ok, category: "" }).category);
  assert.ok(validateListing({ ...ok, confirmed: false }).confirmed, "không được tick sẵn xác nhận");
});

test("tiêu đề đếm theo ký tự, không theo byte", () => {
  const f = { title: "Điện thoại", desc: "", price: 1, category: "x", location: "", confirmed: true };
  assert.equal(validateListing(f).title, undefined);
});

test("bản nháp cục bộ: hỏng hoặc sai kiểu thì bỏ qua", () => {
  assert.equal(parseWizard(null), null);
  assert.equal(parseWizard("không phải json"), null);
  assert.equal(parseWizard("123"), null);
  assert.equal(parseWizard('{"title":5}'), null);
  const w = parseWizard(JSON.stringify({ ...emptyWizard(), title: "Tai nghe", step: 99, cond: "Hỏng", price: "2500000", keys: ["a", 3, "b"] }))!;
  assert.equal(w.title, "Tai nghe");
  assert.equal(w.step, 3);
  assert.equal(w.cond, "Tốt");
  assert.equal(w.price, 2500000);
  assert.deepEqual(w.keys, ["a", "b"]);
});

test("đường dẫn thông báo của web đổi sang route của app", () => {
  assert.equal(linkToRoute("/orders/o_1"), "/orders/o_1");
  assert.equal(linkToRoute("/messages/c_9"), "/chat/c_9");
  assert.equal(linkToRoute("/listing/l_3"), "/listing/l_3");
  assert.equal(linkToRoute("/profile/u_2"), "/seller/u_2");
  assert.equal(linkToRoute("/sell?job=j1"), "/sell/new");
  assert.equal(linkToRoute("/my/listings"), "/sell");
  assert.equal(linkToRoute("/admin/users"), null);
  assert.equal(linkToRoute("/orders/../../etc"), null);
  assert.equal(linkToRoute(""), null);
  assert.equal(linkToRoute(undefined), null);
});

test("bản nháp từ máy chủ (định dạng của web) khôi phục được wizard", () => {
  const w = draftToWizard({
    id: "d1", job_id: "j1", image_keys: ["k1", "k2"],
    form: { title: "Loa Bluetooth", desc: "Còn mới", tags: "#loa", price: 450000, category: "am-thanh", cond: "Như mới", location: "Hà Nội", step: 3, manual: false },
  });
  assert.equal(w.title, "Loa Bluetooth");
  assert.equal(w.price, 450000);
  assert.equal(w.cond, "Như mới");
  assert.equal(w.step, 3);
  assert.equal(w.draftId, "d1");
  assert.equal(w.jobId, "j1");
  assert.deepEqual(w.keys, ["k1", "k2"]);
  // Bản nháp rỗng hoặc thiếu trường không làm app lỗi và luôn quay về bước soạn tin.
  const e = draftToWizard({});
  assert.equal(e.step, 2);
  assert.equal(e.title, "");
  assert.equal(draftToWizard({ form: "hỏng" }).step, 2);
});
