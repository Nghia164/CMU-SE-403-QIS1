package store_test

import (
	"context"
	"os"
	"testing"
	"time"

	"masm/backend/internal/store"
	"masm/backend/migrations"
)

// Trên Postgres thật: dữ liệu trình diễn phải nạp được, giữ đúng thời điểm quá khứ và nhất quán (chỉ mục đơn duy nhất, khóa ngoại).
func TestPostgresShowcase(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("đặt TEST_DATABASE_URL để chạy trên Postgres")
	}
	ctx := context.Background()
	pg, err := store.NewPostgres(ctx, url, migrations.FS)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pg.Close)
	if err := pg.Reset(ctx); err != nil {
		t.Fatal(err)
	}
	store.Seed(pg, "admin@masm.vn", "Admin@12345", false)
	size, ok, err := store.SeedShowcase(pg, "admin@masm.vn", "Demo@12345")
	if err != nil || !ok {
		t.Fatalf("SeedShowcase: ok=%v err=%v", ok, err)
	}
	if size.Listings < 150 || size.Orders < 40 || size.Messages < 500 {
		t.Fatalf("quy mô lạ: %+v", size)
	}
	if _, ok, err := store.SeedShowcase(pg, "admin@masm.vn", "Demo@12345"); err != nil || ok {
		t.Fatalf("lần hai phải bỏ qua: ok=%v err=%v", ok, err)
	}
	now := time.Now()
	orders := pg.AllOrders()
	if len(orders) != size.Orders {
		t.Fatalf("có %d đơn, muốn %d", len(orders), size.Orders)
	}
	old := 0
	for _, o := range orders {
		if o.CreatedAt.After(now) {
			t.Fatalf("đơn %s ở tương lai", o.ID)
		}
		if now.Sub(o.CreatedAt) > 30*24*time.Hour {
			old++
		}
	}
	if old < 10 {
		t.Fatalf("thời điểm quá khứ không được giữ: chỉ %d đơn cũ hơn 30 ngày", old)
	}
	for _, u := range pg.ListUsers() {
		if u.Role == store.RoleSeller && u.Email != "admin@masm.vn" {
			items, sum := pg.ReviewsOf(u.ID, false)
			for _, rv := range items {
				if rv.CreatedAt.After(now) {
					t.Fatalf("đánh giá %s ở tương lai", rv.ID)
				}
			}
			_ = sum
		}
	}
	oldAudit := 0
	for _, a := range pg.Audits(500) {
		if now.Sub(a.CreatedAt) > 7*24*time.Hour {
			oldAudit++
		}
	}
	if oldAudit < 10 {
		t.Fatalf("nhật ký không giữ thời điểm quá khứ: %d", oldAudit)
	}
	listings := pg.ListListings(store.ListFilter{})
	if len(listings) < 90 {
		t.Fatalf("chỉ %d tin đang bán", len(listings))
	}
	st := pg.Stats()
	if st.Revenue <= 0 || st.OpenReports == 0 {
		t.Fatalf("thống kê trống: %+v", st)
	}
	if n := len(pg.AIPriceSamples()); n < 30 {
		t.Fatalf("chỉ %d mẫu giá AI", n)
	}
}
