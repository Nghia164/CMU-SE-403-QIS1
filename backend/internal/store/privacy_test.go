package store_test

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"masm/backend/internal/store"
	"masm/backend/migrations"
)

func newPG(t *testing.T) store.Repo {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("đặt TEST_DATABASE_URL để chạy trên Postgres")
	}
	pg, err := store.NewPostgres(context.Background(), url, migrations.FS)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pg.Close)
	if err := pg.Reset(context.Background()); err != nil {
		t.Fatal(err)
	}
	return pg
}

func TestMemoryPrivacy(t *testing.T)   { privacyContract(t, store.NewMemory()) }
func TestPostgresPrivacy(t *testing.T) { privacyContract(t, newPG(t)) }
func TestMemoryPurge(t *testing.T)     { purgeContract(t, store.NewMemory()) }
func TestPostgresPurge(t *testing.T)   { purgeContract(t, newPG(t)) }

func privacyContract(t *testing.T, r store.Repo) {
	t.Helper()
	seller, _ := r.CreateUser(store.User{Name: "Người bán", Email: "s@x.vn", PasswordHash: "h", Role: store.RoleSeller, Status: "active",
		Phone: "0900000001", Address: "1 Đường A", Bio: "giới thiệu", AvatarKey: "uploads/s/avatar.jpg", AgeConfirmedAt: time.Now()})
	buyer, _ := r.CreateUser(store.User{Name: "Người mua", Email: "b@x.vn", PasswordHash: "h", Role: store.RoleBuyer, Status: "active"})
	other, _ := r.CreateUser(store.User{Name: "Người khác", Email: "o@x.vn", PasswordHash: "h", Role: store.RoleBuyer, Status: "active"})
	if got, _ := r.UserByID(seller.ID); got.AgeConfirmedAt.IsZero() {
		t.Fatal("không lưu thời điểm xác nhận tuổi")
	}

	mk := func(title, status string, keys []string) store.Listing {
		return r.CreateListing(store.Listing{Title: title, Price: 100000, Condition: "Tốt", Category: "khac", Icon: "package",
			SellerID: seller.ID, SellerName: seller.Name, Status: status, ImageKeys: keys})
	}
	sold := mk("Tin đã bán", "sold", []string{"uploads/s/a.jpg"})
	active := mk("Tin đang bán", "active", []string{"uploads/s/b.jpg"})
	hidden := mk("Tin đang ẩn", "hidden", nil)

	order := r.CreateOrder(store.Order{ListingID: sold.ID, ListingTitle: sold.Title, BuyerID: buyer.ID, SellerID: seller.ID, Amount: 100000, Method: "demo", Status: "paid",
		ReceiverName: "Nguyễn Văn B", Phone: "0900000002", Address: "2 Đường B"})

	// còn đơn đang xử lý: cả người mua lẫn người bán đều không xóa được
	for _, id := range []string{buyer.ID, seller.ID} {
		if err := r.AnonymizeUser(id); !errors.Is(err, store.ErrConflict) {
			t.Fatalf("còn đơn paid thì phải ErrConflict, được %v", err)
		}
	}
	if u, _ := r.UserByID(buyer.ID); u.Status != "active" || u.Name != "Người mua" {
		t.Fatalf("bị từ chối thì không được đổi gì: %+v", u)
	}
	order.Status = "delivered"
	if err := r.UpdateOrder(order); err != nil {
		t.Fatal(err)
	}
	if _, err := r.AddReview(store.Review{OrderID: order.ID, SellerID: seller.ID, BuyerID: buyer.ID, BuyerName: buyer.Name, Rating: 5, Comment: "Giao nhanh, 0900000002"}); err != nil {
		t.Fatal(err)
	}

	// dữ liệu gắn với người mua
	_, _ = r.SaveDraft(store.Draft{SellerID: buyer.ID, ImageKeys: []string{}})
	r.SaveDevice(buyer.ID, "ExponentPushToken[abcdefghijklmnopqrstuv]", "android")
	_ = r.AddFavorite(buyer.ID, active.ID)
	_ = r.AddToCart(buyer.ID, active.ID)
	r.AddNotification(store.Notification{UserID: buyer.ID, Kind: "order_paid", Title: "Đơn mới"})
	_ = r.SaveToken(store.Token{UserID: buyer.ID, Kind: "refresh", Hash: "rt1", ExpiresAt: time.Now().Add(time.Hour)})
	conv, err := r.OpenConversation(active.ID, buyer.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := r.AddMessage(store.Message{ConvID: conv.ID, SenderID: buyer.ID, Body: "SĐT của tôi 0900000002"}); err != nil {
		t.Fatal(err)
	}
	if _, err := r.AddMessage(store.Message{ConvID: conv.ID, SenderID: seller.ID, Body: "Vâng ạ"}); err != nil {
		t.Fatal(err)
	}

	if err := r.AnonymizeUser(buyer.ID); err != nil {
		t.Fatalf("người mua hết đơn đang xử lý phải xóa được: %v", err)
	}
	b, _ := r.UserByID(buyer.ID)
	if b.Status != "deleted" || b.Name != store.DeletedUserName || b.Email == "b@x.vn" || b.PasswordHash != "" || b.DeletedAt.IsZero() || b.TokenVersion == 0 {
		t.Fatalf("hồ sơ chưa ẩn danh: %+v", b)
	}
	if _, err := r.UserByEmail("b@x.vn"); !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("email cũ không được còn tra ra: %v", err)
	}
	if got := r.OrdersOfUser(buyer.ID); len(got) != 1 || got[0].ReceiverName != "" || got[0].Phone != "" || got[0].Address != "" {
		t.Fatalf("đơn phải xóa thông tin nhận hàng nhưng giữ đơn: %+v", got)
	}
	if got, _ := r.ReviewsOf(seller.ID, true); len(got) != 1 || got[0].BuyerName != store.DeletedUserName || got[0].Comment != "" || got[0].Rating != 5 {
		t.Fatalf("đánh giá phải ẩn danh, giữ điểm: %+v", got)
	}
	if len(r.DevicesOf(buyer.ID)) != 0 || len(r.DraftsOf(buyer.ID)) != 0 || len(r.Favorites(buyer.ID)) != 0 || len(r.Cart(buyer.ID)) != 0 {
		t.Fatal("thiết bị, nháp, yêu thích, giỏ hàng phải bị xóa")
	}
	if items, _ := r.NotificationsOf(buyer.ID, 10); len(items) != 0 {
		t.Fatal("thông báo phải bị xóa")
	}
	if _, err := r.ConsumeToken("refresh", "rt1"); !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("refresh token phải bị xóa: %v", err)
	}
	msgs := r.Messages(conv.ID, 10)
	if len(msgs) != 2 || msgs[0].Body != "[Tin nhắn đã xóa]" || msgs[1].Body != "Vâng ạ" {
		t.Fatalf("tin nhắn của người đã xóa bị thay, của người kia giữ nguyên: %+v", msgs)
	}

	// người bán: tin đang bán và đang ẩn bị gỡ, tin đã bán giữ; ảnh và tên bị xóa
	if err := r.AnonymizeUser(seller.ID); err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]string{sold.ID: "sold", active.ID: "removed", hidden.ID: "removed"} {
		l, err := r.Listing(id)
		if err != nil || l.Status != want || l.SellerName != store.DeletedUserName || len(l.ImageKeys) != 0 {
			t.Fatalf("tin %s sau khi người bán xóa: %+v %v (muốn %s)", id, l, err, want)
		}
	}
	s, _ := r.UserByID(seller.ID)
	if s.Phone != "" || s.Address != "" || s.Bio != "" || s.AvatarKey != "" || s.Status != "deleted" {
		t.Fatalf("hồ sơ người bán chưa xóa: %+v", s)
	}
	// người dùng khác không bị ảnh hưởng
	if o, _ := r.UserByID(other.ID); o.Status != "active" || o.Name != "Người khác" {
		t.Fatalf("người khác bị ảnh hưởng: %+v", o)
	}
	if err := r.AnonymizeUser("khong-co"); !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("không có người dùng: %v", err)
	}
}

func purgeContract(t *testing.T, r store.Repo) {
	t.Helper()
	u, _ := r.CreateUser(store.User{Name: "Người bán", Email: "p@x.vn", PasswordHash: "h", Role: store.RoleSeller, Status: "active"})
	now := time.Now()
	if _, err := r.SaveDraft(store.Draft{SellerID: u.ID, ImageKeys: []string{}}); err != nil {
		t.Fatal(err)
	}
	r.SaveJob(store.AIJob{ID: "job_old", SellerID: u.ID, Status: "SUCCEEDED", CreatedAt: now})
	_ = r.SaveToken(store.Token{UserID: u.ID, Kind: "reset", Hash: "expired", ExpiresAt: now.Add(-8 * 24 * time.Hour)})
	_ = r.SaveToken(store.Token{UserID: u.ID, Kind: "reset", Hash: "recent", ExpiresAt: now.Add(-2 * 24 * time.Hour)})

	// hiện tại: chưa gì quá hạn, trừ token hết hạn từ 8 ngày trước
	if res := r.Purge(now); res.Drafts != 0 || res.AIJobs != 0 || res.Tokens != 1 {
		t.Fatalf("Purge(now): %+v", res)
	}
	if len(r.DraftsOf(u.ID)) != 1 {
		t.Fatal("bản nháp mới không được xóa")
	}
	if _, err := r.Job("job_old"); err != nil {
		t.Fatal("job mới không được xóa")
	}
	// 31 ngày sau: bản nháp quá 30 ngày
	if res := r.Purge(now.Add(31 * 24 * time.Hour)); res.Drafts != 1 || res.AIJobs != 0 {
		t.Fatalf("Purge(+31d): %+v", res)
	}
	// 181 ngày sau: job AI quá 180 ngày
	if res := r.Purge(now.Add(181 * 24 * time.Hour)); res.AIJobs != 1 {
		t.Fatalf("Purge(+181d): %+v", res)
	}
	if _, err := r.Job("job_old"); !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("job quá hạn phải bị xóa: %v", err)
	}
}
