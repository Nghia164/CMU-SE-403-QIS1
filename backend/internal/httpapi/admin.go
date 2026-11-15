package httpapi

import (
	"errors"
	"regexp"
	"sort"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

func (s *Server) audit(c *gin.Context, action, target string) {
	s.repo.AddAudit(store.AuditLog{ActorID: cur(c).ID, Action: action, Target: target})
}

/* ---------- Báo cáo vi phạm (mọi người dùng đã đăng nhập) ---------- */

func (s *Server) createReport(c *gin.Context) {
	var r struct {
		TargetType string `json:"target_type"`
		TargetID   string `json:"target_id"`
		Reason     string `json:"reason"`
	}
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	r.Reason = strings.TrimSpace(r.Reason)
	if n := utf8.RuneCountInString(r.Reason); n < 5 || n > 500 {
		fail(c, 422, "invalid_reason", "Lý do cần từ 5 đến 500 ký tự.")
		return
	}
	title := ""
	switch r.TargetType {
	case "listing":
		l, err := s.repo.Listing(r.TargetID)
		if err != nil {
			fail(c, 404, "not_found", "Không tìm thấy đối tượng bị báo cáo.")
			return
		}
		title = l.Title
		if l.SellerID == cur(c).ID {
			fail(c, 422, "own_target", "Bạn không thể báo cáo chính mình.")
			return
		}
	case "user":
		u, err := s.repo.UserByID(r.TargetID)
		if err != nil {
			fail(c, 404, "not_found", "Không tìm thấy đối tượng bị báo cáo.")
			return
		}
		title = u.Name
		if u.ID == cur(c).ID {
			fail(c, 422, "own_target", "Bạn không thể báo cáo chính mình.")
			return
		}
	default:
		fail(c, 422, "invalid_target", "Loại đối tượng không hợp lệ.")
		return
	}
	for _, x := range s.repo.ListReports() { // chống gửi trùng: cùng người, cùng đối tượng, báo cáo còn mở (US-4.8)
		if x.ReporterID == cur(c).ID && x.TargetType == r.TargetType && x.TargetID == r.TargetID && x.Status != "done" {
			fail(c, 409, "duplicate_report", "Bạn đã báo cáo nội dung này rồi. Chúng tôi đang xử lý.")
			return
		}
	}
	rep := s.repo.CreateReport(store.Report{TargetType: r.TargetType, TargetID: r.TargetID, TargetTitle: title, Reason: r.Reason, ReporterID: cur(c).ID})
	c.JSON(201, rep)
}

/* ---------- Admin ---------- */

func (s *Server) adminStats(c *gin.Context) { c.JSON(200, s.repo.Stats()) }
func (s *Server) adminUsers(c *gin.Context) { c.JSON(200, gin.H{"items": s.repo.ListUsers()}) }
func (s *Server) adminOrders(c *gin.Context) { c.JSON(200, gin.H{"items": s.repo.AllOrders()}) }
func (s *Server) adminReports(c *gin.Context) { c.JSON(200, gin.H{"items": s.repo.ListReports()}) }

// adminListings: danh sách tin để Admin xem và gỡ. Admin KHÔNG duyệt trước: tin hiển thị ngay khi người bán đăng.
func (s *Server) adminListings(c *gin.Context) {
	st := c.DefaultQuery("status", "all")
	c.JSON(200, gin.H{"items": s.repo.ListListings(store.ListFilter{Query: c.Query("q"), Status: st, Sort: "newest"})})
}

// adminTakedown gỡ tin đang bán vì vi phạm (kèm lý do). Tin đã bán không gỡ được vì đơn đã tạo.
func (s *Server) adminTakedown(c *gin.Context) {
	var r struct{ Reason string }
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	r.Reason = strings.TrimSpace(r.Reason)
	if n := utf8.RuneCountInString(r.Reason); n < 5 || n > 300 {
		fail(c, 422, "invalid_reason", "Lý do cần từ 5 đến 300 ký tự.")
		return
	}
	l, err := s.repo.Listing(c.Param("id"))
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	if l.Status == "sold" {
		fail(c, 409, "listing_sold", "Tin đã bán, không thể gỡ.")
		return
	}
	if l.Status == "removed" {
		fail(c, 409, "already_removed", "Tin đã được gỡ.")
		return
	}
	l.Status = "removed"
	_ = s.repo.UpdateListing(l)
	s.audit(c, "listing.removed", l.ID+": "+r.Reason)
	s.invalidateListings(c.Request.Context())
	s.notify(l.SellerID, "listing_removed", "Tin của bạn đã bị gỡ", l.Title+". Lý do: "+r.Reason, "/my/listings")
	c.JSON(200, l)
}

func (s *Server) adminRestore(c *gin.Context) {
	l, err := s.repo.Listing(c.Param("id"))
	if err != nil || l.Status != "removed" {
		fail(c, 404, "not_found", "Không có tin đã gỡ với mã này.")
		return
	}
	l.Status = "active"
	_ = s.repo.UpdateListing(l)
	s.audit(c, "listing.restored", l.ID)
	s.invalidateListings(c.Request.Context())
	s.notify(l.SellerID, "listing_restored", "Tin của bạn đã được khôi phục", l.Title, "/listing/"+l.ID)
	c.JSON(200, l)
}

func (s *Server) adminSetLock(lock bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		u, err := s.repo.UserByID(c.Param("id"))
		if err != nil {
			fail(c, 404, "not_found", "Không tìm thấy tài khoản.")
			return
		}
		if u.Role == store.RoleAdmin {
			fail(c, 422, "cannot_lock_admin", "Không thể khoá tài khoản quản trị.")
			return
		}
		if u.Status == "deleted" {
			fail(c, 409, "account_deleted", "Tài khoản này đã được chủ sở hữu xóa.")
			return
		}
		reason := ""
		if lock { // khóa phải có lý do để truy vết (UC.20); mở khóa không cần
			var r struct{ Reason string }
			_ = c.ShouldBindJSON(&r)
			reason = strings.TrimSpace(r.Reason)
			if n := utf8.RuneCountInString(reason); n < 5 || n > 300 {
				fail(c, 422, "invalid_reason", "Lý do cần từ 5 đến 300 ký tự.")
				return
			}
		}
		u.Status = map[bool]string{true: "locked", false: "active"}[lock]
		_ = s.repo.UpdateUser(u)
		target := u.ID
		if reason != "" {
			target += " · " + reason
		}
		s.audit(c, "user."+u.Status, target)
		c.JSON(200, u)
	}
}

func (s *Server) adminResolveReport(c *gin.Context) {
	var r struct{ Action, Note string }
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	if r.Action != "remove" && r.Action != "warn" && r.Action != "lock" && r.Action != "ignore" {
		fail(c, 422, "invalid_action", "Hình thức xử lý không hợp lệ.")
		return
	}
	rep, err := s.repo.Report(c.Param("id"))
	if err != nil || rep.Status == "done" {
		fail(c, 404, "not_found", "Không tìm thấy báo cáo đang mở.")
		return
	}
	// Tìm người bán liên quan để khoá khi cần.
	sellerID := rep.TargetID
	if rep.TargetType == "listing" {
		if l, err := s.repo.Listing(rep.TargetID); err == nil {
			sellerID = l.SellerID
			if r.Action == "remove" && l.Status == "active" {
				l.Status = "removed"
				_ = s.repo.UpdateListing(l)
				s.invalidateListings(c.Request.Context())
				s.notify(l.SellerID, "listing_removed", "Tin của bạn đã bị gỡ", l.Title+". Lý do: "+rep.Reason, "/my/listings")
			}
		}
	}
	if r.Action == "lock" {
		if u, err := s.repo.UserByID(sellerID); err == nil && u.Role != store.RoleAdmin {
			u.Status = "locked"
			_ = s.repo.UpdateUser(u)
		}
	}
	rep.Status, rep.Action, rep.Note = "done", r.Action, r.Note
	_ = s.repo.UpdateReport(rep)
	s.audit(c, "report."+r.Action, rep.ID)
	c.JSON(200, rep)
}

/* ---------- Danh mục (E7) ---------- */

var categoryValueRe = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

type categoryReq struct {
	Value string `json:"value"`
	Label string `json:"label"`
	Icon  string `json:"icon"`
}

func (r *categoryReq) valid() bool {
	r.Value, r.Label, r.Icon = strings.TrimSpace(r.Value), strings.TrimSpace(r.Label), strings.TrimSpace(r.Icon)
	if r.Icon == "" {
		r.Icon = "package"
	}
	return categoryValueRe.MatchString(r.Value) && len(r.Value) <= 40 && r.Value != "all" &&
		utf8.RuneCountInString(r.Label) >= 2 && utf8.RuneCountInString(r.Label) <= 40 && len(r.Icon) <= 40
}

func (s *Server) adminCreateCategory(c *gin.Context) {
	var r categoryReq
	if c.ShouldBindJSON(&r) != nil || !r.valid() {
		fail(c, 422, "invalid_category", "Mã danh mục gồm chữ thường, số, gạch ngang; tên từ 2 đến 40 ký tự.")
		return
	}
	for _, x := range s.repo.Categories() {
		if x.Value == r.Value {
			fail(c, 409, "category_exists", "Mã danh mục đã tồn tại.")
			return
		}
	}
	_ = s.repo.SaveCategory(store.Category{Value: r.Value, Label: r.Label, Icon: r.Icon})
	s.audit(c, "category.create", r.Value)
	c.JSON(201, store.Category{Value: r.Value, Label: r.Label, Icon: r.Icon})
}

func (s *Server) adminUpdateCategory(c *gin.Context) {
	var r categoryReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	r.Value = c.Param("value")
	if !r.valid() {
		fail(c, 422, "invalid_category", "Tên danh mục từ 2 đến 40 ký tự.")
		return
	}
	found := false
	for _, x := range s.repo.Categories() {
		found = found || x.Value == r.Value
	}
	if !found {
		fail(c, 404, "not_found", "Không tìm thấy danh mục.")
		return
	}
	_ = s.repo.SaveCategory(store.Category{Value: r.Value, Label: r.Label, Icon: r.Icon})
	s.audit(c, "category.update", r.Value)
	c.JSON(200, store.Category{Value: r.Value, Label: r.Label, Icon: r.Icon})
}

func (s *Server) adminDeleteCategory(c *gin.Context) {
	v := c.Param("value")
	if v == "khac" {
		fail(c, 409, "category_protected", "Danh mục “Khác” là danh mục mặc định, không xóa được.")
		return
	}
	switch err := s.repo.DeleteCategory(v); {
	case errors.Is(err, store.ErrNotFound):
		fail(c, 404, "not_found", "Không tìm thấy danh mục.")
	case errors.Is(err, store.ErrConflict):
		fail(c, 409, "category_in_use", "Còn tin đang dùng danh mục này, chuyển các tin sang danh mục khác trước khi xóa.")
	case err != nil:
		fail(c, 500, "internal", "Lỗi hệ thống.")
	default:
		s.audit(c, "category.delete", v)
		c.Status(204)
	}
}

// adminReviews liệt kê mọi đánh giá (kể cả đã ẩn) để Admin ẩn đánh giá vi phạm (E7). Lọc theo người bán bằng ?seller_id=.
func (s *Server) adminReviews(c *gin.Context) {
	out := []store.Review{}
	if id := c.Query("seller_id"); id != "" {
		out, _ = s.repo.ReviewsOf(id, true)
	} else {
		for _, u := range s.repo.ListUsers() {
			if u.Role == store.RoleSeller {
				rs, _ := s.repo.ReviewsOf(u.ID, true)
				out = append(out, rs...)
			}
		}
		sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.After(out[j].CreatedAt) })
	}
	c.JSON(200, gin.H{"items": out})
}
