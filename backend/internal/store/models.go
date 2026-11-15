// Package store chứa mô hình dữ liệu và kho lưu trữ (Repo).
package store

import (
	"context"
	"errors"
	"time"
)

var (
	ErrNotFound = errors.New("not found")
	ErrConflict = errors.New("conflict")
)

// CurrentTermsVersion là phiên bản Điều khoản và Chính sách quyền riêng tư đang hiệu lực (docs/TERMS-OF-SERVICE.md,
// docs/PRIVACY-POLICY.md). Tăng khi nội dung đổi để buộc người dùng đồng ý lại.
const CurrentTermsVersion = "0.1"

type Role string

const (
	RoleAdmin  Role = "admin"
	RoleSeller Role = "seller"
	RoleBuyer  Role = "buyer"
)

type User struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	Role         Role      `json:"role"`
	Status       string    `json:"status"` // active | locked | pending
	CreatedAt    time.Time `json:"created_at"`
	FailedLogins int       `json:"-"`
	LockedUntil  time.Time `json:"-"`
	// Tăng khi đổi mật khẩu; access token mang phiên bản khác bị từ chối.
	TokenVersion int `json:"-"`
	// Phiên bản điều khoản người dùng đã đồng ý (rỗng = chưa) và thời điểm đồng ý.
	TermsVersion    string    `json:"terms_version"`
	TermsAcceptedAt time.Time `json:"-"`
	// Hồ sơ (US-8.1). Số điện thoại và địa chỉ chỉ hiện cho chính chủ và Admin, không có trong hồ sơ công khai.
	Phone     string `json:"phone"`
	Address   string `json:"address"`
	Bio       string `json:"bio"`
	AvatarKey string `json:"avatar_key"`
	// Xác nhận từ đủ 16 tuổi lúc đăng ký (C28); DeletedAt khác rỗng khi tài khoản đã được ẩn danh.
	AgeConfirmedAt time.Time `json:"-"`
	DeletedAt      time.Time `json:"-"`

	ListingCount int `json:"listing_count"`
}

type Category struct {
	Value string `json:"value"`
	Label string `json:"label"`
	Icon  string `json:"icon"`
}

// Trạng thái tin: draft -> active (hiển thị ngay khi người bán xác nhận, không cần Admin duyệt);
// active -> sold (có đơn) | hidden (người bán ẩn) | removed (Admin gỡ, khôi phục được).
// pending_review và rejected là giá trị cũ, không còn được tạo mới.
type Listing struct {
	ID            string    `json:"id"`
	Title         string    `json:"title"`
	Description   string    `json:"description"`
	Price         int64     `json:"price"`
	OriginalPrice int64     `json:"original_price,omitempty"`
	Condition     string    `json:"condition"`
	Location      string    `json:"location"`
	Category      string    `json:"category"`
	Icon          string    `json:"icon"`
	Hashtags      []string  `json:"hashtags,omitempty"`
	SellerID      string    `json:"seller_id"`
	SellerName    string    `json:"seller_name"`
	Status        string    `json:"status"`
	AIVerdict     string    `json:"ai_verdict,omitempty"`
	AIScore       int       `json:"ai_score,omitempty"`
	AIGenerated   bool      `json:"ai_generated"`
	CreatedAt     time.Time `json:"created_at"`
	ImageKeys     []string  `json:"image_keys"` // khóa object R2; URL dựng ở MarshalJSON (media.go)
}

type Order struct {
	ID           string               `json:"id"`
	ListingID    string               `json:"listing_id"`
	ListingTitle string               `json:"listing_title"`
	BuyerID      string               `json:"buyer_id"`
	SellerID     string               `json:"seller_id"`
	Amount       int64                `json:"amount"`
	Method       string               `json:"method"` // demo (thanh toán giả lập); vnpay/momo chỉ còn trong dữ liệu cũ
	Status       string               `json:"status"` // paid -> shipping -> delivered (đơn mới luôn bắt đầu ở paid)
	ReceiverName string               `json:"receiver_name"`
	Phone        string               `json:"phone"`
	Address      string               `json:"address"`
	Events       map[string]time.Time `json:"events"`
	PaymentRef   string               `json:"payment_ref,omitempty"`
	CreatedAt    time.Time            `json:"created_at"`
}

type Report struct {
	ID          string    `json:"id"`
	TargetType  string    `json:"target_type"` // listing | user
	TargetID    string    `json:"target_id"`
	TargetTitle string    `json:"target_title"`
	Reason      string    `json:"reason"`
	ReporterID  string    `json:"reporter_id"`
	Status      string    `json:"status"` // new | progress | done
	Action      string    `json:"action,omitempty"`
	Note        string    `json:"note,omitempty"`
	Count       int       `json:"count"`
	CreatedAt   time.Time `json:"created_at"`
}

type AIStep struct {
	Label  string `json:"label"`
	Status string `json:"status"` // pending | running | done | error
	Detail string `json:"detail,omitempty"`
}

type PriceSource struct {
	Source    string `json:"source"`
	Title     string `json:"title"`
	Price     int64  `json:"price"`
	Condition string `json:"condition"`
}

type AIResult struct {
	Titles       []string      `json:"titles"`
	Descriptions []string      `json:"descriptions"`
	Hashtags     []string      `json:"hashtags"`
	Quick        int64         `json:"price_quick"`
	Optimal      int64         `json:"price_optimal"`
	Confidence   int           `json:"confidence"`
	Basis        string        `json:"basis"`
	Sources      []PriceSource `json:"sources"`
	// Các trường dưới do AI Service thật trả về (docs/AI-CONTRACT.md); AI giả lập có thể bỏ trống.
	Product  *AIProduct `json:"product,omitempty"`
	PostTime string     `json:"post_time,omitempty"`
	Warnings []string   `json:"warnings,omitempty"`
}

// AIProduct là kết quả nhận diện sản phẩm để người bán kiểm tra và sửa (UC.09).
type AIProduct struct {
	Name       string `json:"name"`
	Category   string `json:"category"`
	Brand      string `json:"brand"`
	Model      string `json:"model"`
	Wear       string `json:"wear"`
	Confidence int    `json:"confidence"`
}

type AIJob struct {
	ID        string    `json:"job_id"`
	SellerID  string    `json:"-"`
	Status    string    `json:"status"` // QUEUED | RUNNING | SUCCEEDED | FAILED
	Progress  int       `json:"progress"`
	Steps     []AIStep  `json:"steps"`
	Result    *AIResult `json:"result,omitempty"`
	Error     string    `json:"error,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// Token là refresh token hoặc token đặt lại mật khẩu. Chỉ lưu hash SHA-256, dùng một lần.
type Token struct {
	ID        string
	UserID    string
	Kind      string // refresh | reset
	Hash      string
	ExpiresAt time.Time
	RevokedAt time.Time // zero = còn hiệu lực
}

type Notification struct {
	ID        string    `json:"id"`
	UserID    string    `json:"-"`
	Kind      string    `json:"kind"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	Link      string    `json:"link"`
	Read      bool      `json:"read"`
	CreatedAt time.Time `json:"created_at"`
}

type AuditLog struct {
	ID        string    `json:"id"`
	ActorID   string    `json:"actor_id"`
	Action    string    `json:"action"`
	Target    string    `json:"target"`
	CreatedAt time.Time `json:"created_at"`
}

type ListFilter struct {
	Query     string
	Category  string
	Sort      string // newest | price_asc | price_desc
	Status    string // mặc định: active
	SellerID  string // chỉ lấy tin của người bán này
	PriceMin  int64  // 0 = không giới hạn
	PriceMax  int64  // 0 = không giới hạn
	Condition string // rỗng = mọi tình trạng
}

type Stats struct {
	Users          int   `json:"users"`
	RemovedListing int   `json:"removed_listings"`
	OpenReports    int   `json:"open_reports"`
	Revenue        int64 `json:"revenue"`
}

// Repo là cổng truy cập dữ liệu. Bản Postgres (Supabase) cài cùng giao diện này.
type Repo interface {
	CreateUser(u User) (User, error)
	UserByEmail(email string) (User, error)
	UserByID(id string) (User, error)
	UpdateUser(u User) error
	ListUsers() []User
	// Ping kiểm tra kết nối CSDL (Postgres); kho RAM luôn trả nil. Dùng cho giám sát sẵn sàng (httpapi/dbhealth.go).
	Ping(ctx context.Context) error
	// AnonymizeUser xóa tài khoản bằng cách ẩn danh (privacy.go); ErrConflict khi còn đơn đang xử lý.
	AnonymizeUser(userID string) error
	// Purge xóa dữ liệu quá hạn lưu (C29).
	Purge(now time.Time) PurgeResult

	Categories() []Category
	SaveCategory(c Category) error   // thêm mới hoặc sửa nhãn và biểu tượng theo value
	DeleteCategory(value string) error // ErrConflict nếu còn tin dùng danh mục; ErrNotFound nếu không có
	CreateListing(l Listing) Listing
	Listing(id string) (Listing, error)
	ListListings(f ListFilter) []Listing
	UpdateListing(l Listing) error
	SimilarListings(id string, limit int) []Listing // similar.go

	// Giỏ hàng và thanh toán giả lập (cart.go).
	Cart(userID string) []Listing
	AddToCart(userID, listingID string) error
	RemoveFromCart(userID, listingID string)
	Checkout(in CheckoutInput) (CheckoutResult, error)

	// Hạn mức gợi ý AI theo người dùng (quota.go). day là ngày giờ Việt Nam (DayVN); def là mặc định từ cấu hình.
	AIQuotaStatus(userID, day string, def int) (used, limit int)
	ConsumeAI(userID, day string, def int) (used, limit int, ok bool) // nguyên tử; ok=false khi đã hết lượt
	RefundAI(userID, day string)
	SetAIQuota(scope string, limit int) error // scope = QuotaDefaultScope hoặc mã người dùng
	ClearAIQuota(userID string)
	AIQuotaTable(day string, def int) (defLimit int, rows []AIQuotaRow)

	CreateOrder(o Order) Order
	Order(id string) (Order, error)
	UpdateOrder(o Order) error
	OrdersOfUser(userID string) []Order
	AllOrders() []Order

	CreateReport(r Report) Report
	Report(id string) (Report, error)
	UpdateReport(r Report) error
	ListReports() []Report

	// Bản nháp wizard đăng tin (drafts.go).
	SaveDraft(d Draft) (Draft, error)
	Draft(sellerID, id string) (Draft, error)
	DraftsOf(sellerID string) []Draft
	DeleteDraft(sellerID, id string)

	// Yêu thích và đánh giá (social.go).
	AddFavorite(userID, listingID string) error
	RemoveFavorite(userID, listingID string)
	Favorites(userID string) []Listing
	AddReview(r Review) (Review, error)
	ReviewOfOrder(orderID string) (Review, error)
	ReviewsOf(sellerID string, includeHidden bool) ([]Review, ReviewSummary)
	SetReviewHidden(id string, hidden bool) error

	// Nhắn tin (chat.go).
	OpenConversation(listingID, buyerID string) (Conversation, error)
	Conversation(id string) (Conversation, error)
	ConversationsOf(userID string) []ConversationView
	AddMessage(m Message) (Message, error)
	Messages(convID string, limit int) []Message
	MarkConversationRead(convID, userID string)

	SaveJob(j AIJob)
	Job(id string) (AIJob, error)

	SaveToken(t Token) error
	// ConsumeToken đánh dấu token đã dùng, một cách nguyên tử. Không có/hết hạn: ErrNotFound.
	// Token đã dùng rồi: trả token cùng ErrConflict (dấu hiệu bị đánh cắp/dùng lại).
	ConsumeToken(kind, hash string) (Token, error)
	RevokeTokens(userID, kind string)

	AddNotification(n Notification) Notification

	// Thiết bị nhận thông báo đẩy (devices.go).
	SaveDevice(userID, token, platform string)
	RemoveDevice(userID, token string)
	DropDevice(token string)
	DevicesOf(userID string) []Device

	NotificationsOf(userID string, limit int) (items []Notification, unread int)
	MarkNotificationRead(userID, id string) error // id rỗng = đánh dấu tất cả

	AddAudit(a AuditLog)
	// AuditsByTarget trả nhật ký có target bắt đầu bằng prefix, mới nhất trước (dùng cho lịch sử sửa tin).
	AuditsByTarget(prefix string) []AuditLog
	Audits(limit int) []AuditLog // mới nhất trước (adminstats.go)
	AIStats() AIStats
	AIPriceSamples() []AIPriceSample // chất lượng giá AI so với giá niêm yết và giá bán thực (aiquality.go)
	Stats() Stats
}
