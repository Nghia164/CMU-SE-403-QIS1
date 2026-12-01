package store

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"log/slog"
	"time"
)

// Dữ liệu trình diễn (showcase): một chợ đã hoạt động nhiều tháng với người dùng, tin đăng, đơn hàng, đánh giá, tin nhắn,
// báo cáo, thông báo và nhật ký. Dữ liệu do tools/seed/gen_showcase.py sinh ra (cố định, lặp lại được) và nhúng vào đây;
// mọi thời điểm là "số phút trước lúc nạp", nên trang luôn trông đang hoạt động.
//
//go:embed seeddata/showcase.json
var showcaseJSON []byte

type scUser struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Email   string `json:"email"`
	Role    string `json:"role"`
	Status  string `json:"status"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Bio     string `json:"bio"`
	AgeDays int    `json:"age_days"`
}

type scListing struct {
	ID         string   `json:"id"`
	Seller     string   `json:"seller"`
	SellerName string   `json:"seller_name"`
	Title      string   `json:"title"`
	Desc       string   `json:"desc"`
	Price      int64    `json:"price"`
	Orig       int64    `json:"orig"`
	Cond       string   `json:"cond"`
	Loc        string   `json:"loc"`
	Cat        string   `json:"cat"`
	Icon       string   `json:"icon"`
	Tags       []string `json:"tags"`
	Status     string   `json:"status"`
	AgeMin     int      `json:"age_min"`
	AI         bool     `json:"ai"`
	Verdict    string   `json:"verdict"`
	Score      int      `json:"score"`
	ImageKeys  []string `json:"image_keys"`
}

type scJob struct {
	ID     string    `json:"id"`
	Seller string    `json:"seller"`
	Status string    `json:"status"`
	Error  string    `json:"error"`
	AgeMin int       `json:"age_min"`
	Result *AIResult `json:"result"`
}

type scOrder struct {
	ID       string         `json:"id"`
	Listing  string         `json:"listing"`
	Buyer    string         `json:"buyer"`
	Seller   string         `json:"seller"`
	Amount   int64          `json:"amount"`
	Status   string         `json:"status"`
	AgeMin   int            `json:"age_min"`
	Events   map[string]int `json:"events"`
	Receiver string         `json:"receiver"`
	Phone    string         `json:"phone"`
	Address  string         `json:"address"`
	Ref      string         `json:"ref"`
	Title    string         `json:"title"`
}

type scReview struct {
	Order     string `json:"order"`
	Seller    string `json:"seller"`
	Buyer     string `json:"buyer"`
	BuyerName string `json:"buyer_name"`
	Rating    int    `json:"rating"`
	Comment   string `json:"comment"`
	AgeMin    int    `json:"age_min"`
	Hidden    bool   `json:"hidden"`
}

type scMessage struct {
	From   string `json:"frm"`
	Body   string `json:"body"`
	AgeMin int    `json:"age_min"`
}

type scConv struct {
	Listing  string      `json:"listing"`
	Buyer    string      `json:"buyer"`
	Messages []scMessage `json:"messages"`
}

type scReport struct {
	ID       string `json:"id"`
	Listing  string `json:"listing"`
	Title    string `json:"title"`
	Reason   string `json:"reason"`
	Reporter string `json:"reporter"`
	Count    int    `json:"count"`
	Status   string `json:"status"`
	Action   string `json:"action"`
	Note     string `json:"note"`
	AgeMin   int    `json:"age_min"`
}

type scNote struct {
	User   string `json:"user"`
	Kind   string `json:"kind"`
	Title  string `json:"title"`
	Body   string `json:"body"`
	Link   string `json:"link"`
	AgeMin int    `json:"age_min"`
	Read   bool   `json:"read"`
}

type scAudit struct {
	Actor  string `json:"actor"`
	Action string `json:"action"`
	Target string `json:"target"`
	AgeMin int    `json:"age_min"`
}

type scFav struct {
	User    string `json:"user"`
	Listing string `json:"listing"`
}

type showcaseData struct {
	Users         []scUser    `json:"users"`
	Listings      []scListing `json:"listings"`
	Jobs          []scJob     `json:"jobs"`
	Orders        []scOrder   `json:"orders"`
	Reviews       []scReview  `json:"reviews"`
	Conversations []scConv    `json:"conversations"`
	Favorites     []scFav     `json:"favorites"`
	Reports       []scReport  `json:"reports"`
	Notifications []scNote    `json:"notifications"`
	Audits        []scAudit   `json:"audits"`
}

// ShowcaseSize cho biết quy mô bộ dữ liệu trình diễn (dùng để ghi log và kiểm thử).
type ShowcaseSize struct{ Users, Listings, Orders, Reviews, Conversations, Messages, Reports, Notifications int }

// SeedShowcase nạp bộ dữ liệu trình diễn; mọi tài khoản mẫu dùng chung `password` (rỗng = ngẫu nhiên). Idempotent: đã nạp rồi (người dùng đầu tiên đã tồn tại) thì bỏ qua và trả (_, false, nil).
func SeedShowcase(r Repo, adminEmail, password string) (ShowcaseSize, bool, error) {
	var d showcaseData
	if err := json.Unmarshal(showcaseJSON, &d); err != nil {
		return ShowcaseSize{}, false, fmt.Errorf("showcase.json hỏng: %w", err)
	}
	if len(d.Users) == 0 {
		return ShowcaseSize{}, false, nil
	}
	if _, err := r.UserByID(d.Users[0].ID); err == nil {
		return ShowcaseSize{}, false, nil
	}
	admin, err := r.UserByEmail(adminEmail)
	if err != nil {
		return ShowcaseSize{}, false, fmt.Errorf("chưa có tài khoản Admin %q: %w", adminEmail, err)
	}
	now := time.Now()
	ago := func(min int) time.Time { return now.Add(-time.Duration(min) * time.Minute) }
	actor := func(a string) string {
		if a == "admin" {
			return admin.ID
		}
		return a
	}
	if password == "" {
		password = NewID("sc_") + NewID("") // ngẫu nhiên, không ai biết: chỉ Admin xem được dữ liệu mẫu
	}
	pw := hash(password) // mọi tài khoản mẫu dùng chung mật khẩu này

	for _, u := range d.Users {
		created := ago(u.AgeDays * 1440)
		_, err := r.CreateUser(User{ID: u.ID, Name: u.Name, Email: u.Email, PasswordHash: pw, Role: Role(u.Role), Status: u.Status, CreatedAt: created,
			TermsVersion: CurrentTermsVersion, TermsAcceptedAt: created, AgeConfirmedAt: created, Phone: u.Phone, Address: u.Address, Bio: u.Bio})
		if err != nil {
			return ShowcaseSize{}, false, fmt.Errorf("tạo người dùng %s: %w", u.Email, err)
		}
	}
	listings := map[string]scListing{}
	for _, l := range d.Listings {
		r.CreateListing(Listing{ID: l.ID, Title: l.Title, Description: l.Desc, Price: l.Price, OriginalPrice: l.Orig, Condition: l.Cond, Location: l.Loc,
			Category: l.Cat, Icon: l.Icon, Hashtags: l.Tags, SellerID: l.Seller, SellerName: l.SellerName, Status: l.Status, AIVerdict: l.Verdict, AIScore: l.Score,
			AIGenerated: l.AI, CreatedAt: ago(l.AgeMin), ImageKeys: l.ImageKeys})
		listings[l.ID] = l
	}
	labels := []string{"Nhận diện sản phẩm", "Tìm giá tham khảo", "Định giá", "Soạn nội dung tin"}
	for _, j := range d.Jobs {
		steps := make([]AIStep, len(labels))
		for i, lb := range labels {
			steps[i] = AIStep{Label: lb, Status: "done"}
		}
		job := AIJob{ID: j.ID, SellerID: j.Seller, Status: j.Status, Progress: 100, Steps: steps, Result: j.Result, CreatedAt: ago(j.AgeMin)}
		if j.Status == "FAILED" {
			job.Progress, job.Error = 0, j.Error
			steps[0].Status = "error"
			for i := 1; i < len(steps); i++ {
				steps[i].Status = "pending"
			}
		}
		r.SaveJob(job)
	}
	for _, o := range d.Orders {
		ev := map[string]time.Time{}
		for k, v := range o.Events {
			ev[k] = ago(v)
		}
		r.CreateOrder(Order{ID: o.ID, ListingID: o.Listing, ListingTitle: o.Title, BuyerID: o.Buyer, SellerID: o.Seller, Amount: o.Amount, Method: "demo",
			Status: o.Status, ReceiverName: o.Receiver, Phone: o.Phone, Address: o.Address, Events: ev, PaymentRef: o.Ref, CreatedAt: ago(o.AgeMin)})
	}
	for _, rv := range d.Reviews {
		got, err := r.AddReview(Review{OrderID: rv.Order, SellerID: rv.Seller, BuyerID: rv.Buyer, BuyerName: rv.BuyerName, Rating: rv.Rating, Comment: rv.Comment, CreatedAt: ago(rv.AgeMin)})
		if err != nil {
			return ShowcaseSize{}, false, fmt.Errorf("tạo đánh giá: %w", err)
		}
		if rv.Hidden {
			_ = r.SetReviewHidden(got.ID, true)
		}
	}
	msgs := 0
	for _, c := range d.Conversations {
		cv, err := r.OpenConversation(c.Listing, c.Buyer)
		if err != nil {
			continue
		}
		sellerID := listings[c.Listing].Seller
		var last scMessage
		for _, m := range c.Messages {
			sender := c.Buyer
			if m.From == "seller" {
				sender = sellerID
			}
			if _, err := r.AddMessage(Message{ConvID: cv.ID, SenderID: sender, Body: m.Body, CreatedAt: ago(m.AgeMin)}); err == nil {
				msgs++
				last = m
			}
		}
		if last.AgeMin > 2*1440 { // hội thoại cũ: hai bên đã đọc hết
			r.MarkConversationRead(cv.ID, c.Buyer)
			r.MarkConversationRead(cv.ID, sellerID)
		} else if last.From == "buyer" { // tin mới nhất của người mua: người mua đã đọc, người bán chưa
			r.MarkConversationRead(cv.ID, c.Buyer)
		} else {
			r.MarkConversationRead(cv.ID, sellerID)
		}
	}
	for _, f := range d.Favorites {
		_ = r.AddFavorite(f.User, f.Listing)
	}
	for _, rp := range d.Reports {
		created := r.CreateReport(Report{ID: rp.ID, TargetType: "listing", TargetID: rp.Listing, TargetTitle: rp.Title, Reason: rp.Reason, ReporterID: rp.Reporter, CreatedAt: ago(rp.AgeMin)})
		created.Status, created.Action, created.Note, created.Count = rp.Status, rp.Action, rp.Note, rp.Count
		_ = r.UpdateReport(created)
	}
	for _, n := range d.Notifications {
		got := r.AddNotification(Notification{UserID: n.User, Kind: n.Kind, Title: n.Title, Body: n.Body, Link: n.Link, CreatedAt: ago(n.AgeMin)})
		if n.Read {
			_ = r.MarkNotificationRead(n.User, got.ID)
		}
	}
	for _, a := range d.Audits {
		r.AddAudit(AuditLog{ActorID: actor(a.Actor), Action: a.Action, Target: a.Target, CreatedAt: ago(a.AgeMin)})
	}
	size := ShowcaseSize{Users: len(d.Users), Listings: len(d.Listings), Orders: len(d.Orders), Reviews: len(d.Reviews), Conversations: len(d.Conversations),
		Messages: msgs, Reports: len(d.Reports), Notifications: len(d.Notifications)}
	slog.Info("showcase.seeded", "users", size.Users, "listings", size.Listings, "orders", size.Orders, "reviews", size.Reviews,
		"conversations", size.Conversations, "messages", size.Messages, "reports", size.Reports, "notifications", size.Notifications)
	return size, true, nil
}
