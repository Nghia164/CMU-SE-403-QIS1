package httpapi

import (
	"log/slog"
	"encoding/json"
	"strconv"
	"context"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/ai"
	"masm/backend/internal/store"
)

var conditions = map[string]bool{"Mới": true, "Như mới": true, "Tốt": true, "Khá": true, "Cũ": true}

func (s *Server) categories(c *gin.Context) { c.JSON(200, s.repo.Categories()) }

func (s *Server) listListings(c *gin.Context) {
	// Cache ngắn cho truy vấn công khai; mọi thay đổi tin đăng làm mất hiệu lực (invalidateListings).
	key := "listings:" + c.Request.URL.Query().Encode()
	cacheable := len(key) <= 512
	if cacheable {
		if b, ok := s.cache.Get(c.Request.Context(), key); ok {
			c.Header("X-Cache", "HIT")
			c.Data(200, "application/json; charset=utf-8", b)
			return
		}
	}
	pmin, _ := strconv.ParseInt(c.Query("price_min"), 10, 64)
	pmax, _ := strconv.ParseInt(c.Query("price_max"), 10, 64)
	out := s.repo.ListListings(store.ListFilter{Query: c.Query("q"), Category: c.Query("cat"), Sort: c.Query("sort"),
		PriceMin: pmin, PriceMax: pmax, Condition: c.Query("condition")})
	if out == nil { // luôn trả mảng, không trả null (client có kiểu mảng)
		out = []store.Listing{}
	}
	// Phân trang: page bắt đầu từ 1; page_size mặc định 24, tối đa 60. Không truyền page thì trả toàn bộ (tương thích client cũ).
	total := len(out)
	resp := gin.H{"items": out, "total": total}
	if page, _ := strconv.Atoi(c.Query("page")); page >= 1 {
		size, _ := strconv.Atoi(c.Query("page_size"))
		if size < 1 || size > 60 {
			size = 24
		}
		from := (page - 1) * size
		if from > total {
			from = total
		}
		to := from + size
		if to > total {
			to = total
		}
		resp = gin.H{"items": out[from:to], "total": total, "page": page, "page_size": size}
	}
	body, err := json.Marshal(resp)
	if err != nil {
		fail(c, 500, "internal", "Lỗi hệ thống.")
		return
	}
	// Kết quả rỗng không được cache: lỗi CSDL cũng cho ra danh sách rỗng (kho chỉ ghi log), cache lại sẽ giữ "không có gì" thêm 30 giây sau khi CSDL hồi phục (H4).
	if cacheable && total > 0 {
		s.cache.Set(c.Request.Context(), key, body, searchCacheTTL)
		c.Header("X-Cache", "MISS")
	}
	c.Data(200, "application/json; charset=utf-8", body)
}

// searchCacheTTL là thời gian tối đa một kết quả tìm kiếm được giữ khi không có thay đổi nào làm mất hiệu lực.
const searchCacheTTL = 30 * time.Second

func (s *Server) getListing(c *gin.Context) {
	l, err := s.repo.Listing(c.Param("id"))
	if err != nil || (l.Status != "active" && l.Status != "sold") {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	c.JSON(200, l)
}

type createListingReq struct {
	Title         string   `json:"title"`
	Description   string   `json:"description"`
	Price         int64    `json:"price"`
	OriginalPrice int64    `json:"original_price"`
	Condition     string   `json:"condition"`
	Location      string   `json:"location"`
	Category      string   `json:"category"`
	Hashtags      []string `json:"hashtags"`
	AIGenerated   bool     `json:"ai_generated"`
	// JobID là job AI đã gợi ý nội dung này (nếu có), để lưu lịch sử gợi ý theo tin (US-2.8).
	JobID string `json:"job_id"`
	// ImageKeys là khóa ảnh đã tải lên và xác nhận (/uploads/complete), tối đa 5; ảnh đầu tiên là ảnh đại diện.
	ImageKeys []string `json:"image_keys"`
	// Người bán phải xác nhận đã xem lại nội dung (kể cả phần AI gợi ý) trước khi đăng.
	Confirmed bool `json:"confirmed"`
}

// checkListingImages kiểm tra ảnh gắn vào tin: tối đa 5, không trùng, thuộc về người đăng và đã qua /uploads/complete.
func (s *Server) checkListingImages(c *gin.Context, keys []string) bool {
	if len(keys) > 5 {
		fail(c, 422, "invalid_images", "Mỗi tin tối đa 5 ảnh.")
		return false
	}
	seen := map[string]bool{}
	for _, k := range keys {
		if seen[k] {
			fail(c, 422, "invalid_images", "Có ảnh bị trùng.")
			return false
		}
		seen[k] = true
	}
	if !ownsKeys(cur(c).ID, keys) {
		fail(c, 403, "invalid_image_key", "Ảnh không thuộc về tài khoản của bạn.")
		return false
	}
	return s.requireVerifiedUploads(c, keys)
}

func (s *Server) createListing(c *gin.Context) {
	var r createListingReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	if !r.Confirmed {
		fail(c, 422, "confirm_required", "Bạn cần xác nhận đã xem lại nội dung trước khi đăng.")
		return
	}
	r.Title, r.Description = strings.TrimSpace(r.Title), strings.TrimSpace(r.Description)
	if n := utf8.RuneCountInString(r.Title); n < 5 || n > 120 {
		fail(c, 422, "invalid_title", "Tiêu đề cần từ 5 đến 120 ký tự.")
		return
	}
	if utf8.RuneCountInString(r.Description) > 2000 {
		fail(c, 422, "invalid_description", "Mô tả tối đa 2000 ký tự.")
		return
	}
	if r.Price <= 0 || r.Price > 1_000_000_000 {
		fail(c, 422, "invalid_price", "Giá cần lớn hơn 0 và nhỏ hơn 1.000.000.000 ₫.")
		return
	}
	if !conditions[r.Condition] {
		fail(c, 422, "invalid_condition", "Tình trạng không hợp lệ.")
		return
	}
	icon := ""
	for _, ct := range s.repo.Categories() {
		if ct.Value == r.Category {
			icon = ct.Icon
		}
	}
	if icon == "" {
		fail(c, 422, "invalid_category", "Danh mục không hợp lệ.")
		return
	}
	if len(r.Hashtags) > 10 {
		r.Hashtags = r.Hashtags[:10]
	}
	if !s.checkListingImages(c, r.ImageKeys) {
		return
	}
	u := cur(c)
	l := s.repo.CreateListing(store.Listing{
		Title: r.Title, Description: r.Description, Price: r.Price, OriginalPrice: r.OriginalPrice,
		Condition: r.Condition, Location: r.Location, Category: r.Category, Icon: icon, Hashtags: r.Hashtags,
		SellerID: u.ID, SellerName: u.Name, Status: "active", AIGenerated: r.AIGenerated, ImageKeys: r.ImageKeys,
	})
	s.runner.IndexListing(l) // sinh embedding ở nền để có "sản phẩm tương tự" (B10)
	if r.JobID != "" {
		if j, err := s.repo.Job(r.JobID); err == nil && j.SellerID == u.ID {
			s.audit(c, "listing.ai_job", l.ID+": "+r.JobID)
		}
	}
	s.invalidateListings(c.Request.Context())
	c.JSON(201, l)
}

/* ---------- AI job: tạo job rồi trả job_id, client poll ---------- */

func (s *Server) createAIJob(c *gin.Context) {
	var in ai.Input
	if c.ShouldBindJSON(&in) != nil || len(in.ImageKeys) == 0 || len(in.ImageKeys) > 5 {
		fail(c, 422, "invalid_images", "Cần từ 1 đến 5 ảnh để AI phân tích.")
		return
	}
	if !ownsKeys(cur(c).ID, in.ImageKeys) {
		fail(c, 403, "invalid_image_key", "Ảnh không thuộc về tài khoản của bạn.")
		return
	}
	if !s.requireVerifiedUploads(c, in.ImageKeys) {
		return
	}
	// Trừ một lượt trước khi tạo job (nguyên tử); hết lượt thì 429 và gợi ý đăng thủ công (US-2.10).
	day := store.DayVN(time.Now())
	if _, lim, ok := s.repo.ConsumeAI(cur(c).ID, day, s.quotaDefault()); !ok {
		c.AbortWithStatusJSON(429, gin.H{
			"error":     errBody(c, "ai_quota_exceeded", "Bạn đã dùng hết lượt gợi ý hôm nay. Lượt được làm mới lúc 00:00. Bạn vẫn có thể đăng thủ công."),
			"limit":     lim,
			"resets_at": store.NextResetVN(time.Now()),
		})
		return
	}
	j, err := s.runner.Enqueue(cur(c).ID, in)
	if err != nil {
		s.repo.RefundAI(cur(c).ID, day)
		fail(c, 503, "ai_busy", "Hệ thống AI đang bận. Bạn có thể đăng tin thủ công.")
		return
	}
	// Nối request_id của lệnh gọi này với job_id (AI Service dùng job_id làm trace_id): tìm trong Loki theo một trong hai.
	slog.Info("ai.job.created", "request_id", c.GetString(ctxRequestID), "job_id", j.ID, "trace_id", j.ID, "user_id", cur(c).ID)
	c.JSON(202, gin.H{"job_id": j.ID, "status": j.Status})
}

func (s *Server) getAIJob(c *gin.Context) {
	j, err := s.repo.Job(c.Param("id"))
	if err != nil || j.SellerID != cur(c).ID {
		fail(c, 404, "not_found", "Không tìm thấy job.")
		return
	}
	c.JSON(200, j)
}

// regenerateContent: "Tạo lại" chỉ phần nội dung, không trừ lượt hạn mức (US-2.5).
func (s *Server) regenerateContent(c *gin.Context) {
	var r ai.ContentRequest
	if c.ShouldBindJSON(&r) != nil || strings.TrimSpace(r.Product.Name) == "" {
		fail(c, 422, "invalid_product", "Cần thông tin sản phẩm để tạo lại nội dung.")
		return
	}
	if r.Variant < 1 || r.Variant > 20 {
		r.Variant = 1
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 45*time.Second)
	defer cancel()
	out, err := s.runner.Regenerate(ctx, r)
	if err != nil {
		fail(c, 503, "ai_unavailable", "Chưa tạo lại được nội dung. Bạn có thể tự sửa hoặc thử lại sau.")
		return
	}
	c.JSON(200, out)
}

// similarListings: sản phẩm tương tự, công khai (US-4.4). Chỉ cho tin đang hiển thị.
func (s *Server) similarListings(c *gin.Context) {
	l, err := s.repo.Listing(c.Param("id"))
	if err != nil || (l.Status != "active" && l.Status != "sold") {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	out := s.repo.SimilarListings(l.ID, 6)
	if out == nil {
		out = []store.Listing{}
	}
	c.JSON(200, gin.H{"items": out})
}
