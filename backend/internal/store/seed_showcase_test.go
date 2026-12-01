package store

import (
	"strings"
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func bcryptOK(h, pw string) bool { return bcrypt.CompareHashAndPassword([]byte(h), []byte(pw)) == nil }

func newShowcaseRepo(t *testing.T) *Memory {
	t.Helper()
	m := NewMemory()
	Seed(m, "admin@masm.vn", "Admin@12345", false)
	if _, ok, err := SeedShowcase(m, "admin@masm.vn", "Demo@12345"); err != nil || !ok {
		t.Fatalf("SeedShowcase: ok=%v err=%v", ok, err)
	}
	return m
}

func TestShowcaseScaleLooksLikeAnActiveMarketplace(t *testing.T) {
	m := newShowcaseRepo(t)
	if n := len(m.ListUsers()); n < 50 {
		t.Fatalf("chỉ %d người dùng", n)
	}
	active := m.ListListings(ListFilter{})
	if len(active) < 90 {
		t.Fatalf("chỉ %d tin đang bán", len(active))
	}
	if len(m.AllOrders()) < 40 {
		t.Fatalf("chỉ %d đơn hàng", len(m.AllOrders()))
	}
	st := m.Stats()
	if st.Revenue <= 0 || st.OpenReports == 0 || st.RemovedListing == 0 {
		t.Fatalf("thống kê trống: %+v", st)
	}
	if s := m.AIStats(); s.Total == 0 {
		t.Fatalf("chưa có thống kê AI: %+v", s)
	}
	if n := len(m.AIPriceSamples()); n < 30 {
		t.Fatalf("chỉ %d mẫu giá AI", n)
	}
	cats := map[string]bool{}
	for _, c := range m.Categories() {
		cats[c.Value] = true
	}
	perCat := map[string]int{}
	for _, l := range active {
		if !cats[l.Category] {
			t.Fatalf("tin %s có danh mục lạ %q", l.ID, l.Category)
		}
		perCat[l.Category]++
		if l.Price <= 0 || len(l.ImageKeys) == 0 || !strings.HasPrefix(l.ImageKeys[0], "seed/") {
			t.Fatalf("tin %s thiếu giá hoặc ảnh: %+v", l.ID, l)
		}
	}
	for c := range cats {
		if perCat[c] < 8 {
			t.Fatalf("danh mục %s chỉ có %d tin", c, perCat[c])
		}
	}
}

// Dữ liệu phải nhất quán như một chợ thật: mỗi tin đã bán có đúng một đơn, đánh giá chỉ trên đơn đã giao, thời gian hợp lý.
func TestShowcaseIsInternallyConsistent(t *testing.T) {
	m := newShowcaseRepo(t)
	now := time.Now()
	orders := m.AllOrders()
	byListing := map[string]int{}
	for _, o := range orders {
		byListing[o.ListingID]++
		l, err := m.Listing(o.ListingID)
		if err != nil || l.Status != "sold" {
			t.Fatalf("đơn %s trỏ tới tin %s không ở trạng thái sold (%v, %s)", o.ID, o.ListingID, err, l.Status)
		}
		if o.CreatedAt.After(now) || o.CreatedAt.Before(l.CreatedAt) {
			t.Fatalf("đơn %s có thời gian vô lý: đơn %v, tin %v", o.ID, o.CreatedAt, l.CreatedAt)
		}
		if _, err := m.UserByID(o.BuyerID); err != nil || o.BuyerID == o.SellerID {
			t.Fatalf("đơn %s có người mua không hợp lệ", o.ID)
		}
		prev := o.CreatedAt
		for _, k := range []string{"paid", "shipping", "delivered"} {
			if ts, ok := o.Events[k]; ok {
				if ts.Before(prev.Add(-time.Second)) || ts.After(now) {
					t.Fatalf("đơn %s: mốc %s sai thứ tự (%v)", o.ID, k, ts)
				}
				prev = ts
			}
		}
		if (o.Status == "delivered") != (o.Events["delivered"] != time.Time{}) {
			t.Fatalf("đơn %s: trạng thái %s lệch mốc delivered", o.ID, o.Status)
		}
		if rv, err := m.ReviewOfOrder(o.ID); err == nil && o.Status != "delivered" {
			t.Fatalf("đánh giá %s trên đơn chưa giao", rv.ID)
		}
	}
	for id, n := range byListing {
		if n != 1 {
			t.Fatalf("tin %s có %d đơn", id, n)
		}
	}
	sold := 0
	for _, l := range m.ListListings(ListFilter{Status: "sold"}) {
		sold++
		if byListing[l.ID] != 1 {
			t.Fatalf("tin đã bán %s không có đơn", l.ID)
		}
	}
	if sold != len(orders) {
		t.Fatalf("%d tin đã bán nhưng %d đơn", sold, len(orders))
	}
	for _, u := range m.ListUsers() {
		if u.Role != RoleSeller {
			continue
		}
		_, sum := m.ReviewsOf(u.ID, false)
		if sum.Count > 0 && (sum.Average < 1 || sum.Average > 5) {
			t.Fatalf("điểm trung bình lạ của %s: %v", u.Name, sum.Average)
		}
	}
}

func TestShowcaseMessagesAndNotifications(t *testing.T) {
	m := newShowcaseRepo(t)
	now := time.Now()
	convs, msgs := 0, 0
	for _, u := range m.ListUsers() {
		for _, cv := range m.ConversationsOf(u.ID) {
			l, err := m.Listing(cv.ListingID)
			if err != nil {
				t.Fatalf("hội thoại %s trỏ tới tin không tồn tại", cv.ID)
			}
			for _, ms := range m.Messages(cv.ID, 100) {
				msgs++
				if ms.CreatedAt.Before(l.CreatedAt) || ms.CreatedAt.After(now) {
					t.Fatalf("tin nhắn %s có thời gian vô lý", ms.ID)
				}
			}
			convs++
		}
	}
	if convs < 200 || msgs < 500 { // mỗi hội thoại xuất hiện ở cả hai phía
		t.Fatalf("quá ít hội thoại (%d) hoặc tin nhắn (%d)", convs, msgs)
	}
	unread := 0
	total := 0
	for _, u := range m.ListUsers() {
		items, un := m.NotificationsOf(u.ID, 500)
		total += len(items)
		unread += un
	}
	if total < 300 || unread == 0 || unread > total/2 {
		t.Fatalf("thông báo bất thường: tổng %d, chưa đọc %d", total, unread)
	}
}

func TestShowcaseSeedIsIdempotent(t *testing.T) {
	m := newShowcaseRepo(t)
	before := len(m.ListListings(ListFilter{})) + len(m.AllOrders())
	if _, ok, err := SeedShowcase(m, "admin@masm.vn", "Demo@12345"); err != nil || ok {
		t.Fatalf("lần hai phải bỏ qua: ok=%v err=%v", ok, err)
	}
	if after := len(m.ListListings(ListFilter{})) + len(m.AllOrders()); after != before {
		t.Fatalf("nạp lại làm nhân đôi dữ liệu: %d -> %d", before, after)
	}
}

func TestShowcaseDemoAccountsStillWork(t *testing.T) {
	m := NewMemory()
	Seed(m, "admin@masm.vn", "Admin@12345", true)
	if _, _, err := SeedShowcase(m, "admin@masm.vn", "Demo@12345"); err != nil {
		t.Fatal(err)
	}
	for _, e := range []string{"seller@masm.vn", "buyer@masm.vn", "khoa.tran@demo.masm.vn"} {
		if _, err := m.UserByEmail(e); err != nil {
			t.Fatalf("thiếu tài khoản %s: %v", e, err)
		}
	}
}

func TestShowcasePasswordIsConfigurableOrRandom(t *testing.T) {
	login := func(pw string) (hashOK bool) {
		m := NewMemory()
		Seed(m, "admin@masm.vn", "Admin@12345", false)
		if _, _, err := SeedShowcase(m, "admin@masm.vn", pw); err != nil {
			t.Fatal(err)
		}
		u, err := m.UserByEmail("khoa.tran@demo.masm.vn")
		if err != nil {
			t.Fatal(err)
		}
		return bcryptOK(u.PasswordHash, "Demo@12345")
	}
	if !login("Demo@12345") {
		t.Fatal("mật khẩu cấu hình phải đăng nhập được")
	}
	if login("") || login("khac-hoan-toan-123") {
		t.Fatal("mật khẩu rỗng hoặc khác không được trùng Demo@12345")
	}
}
