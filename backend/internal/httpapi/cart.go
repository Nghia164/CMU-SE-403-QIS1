package httpapi

import (
	"errors"
	"log"
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/payment"
	"masm/backend/internal/store"
)

var phoneRe = regexp.MustCompile(`^(0|\+84)\d{9}$`)

type cartItem struct {
	Listing   store.Listing `json:"listing"`
	Available bool          `json:"available"`
	Reason    string        `json:"reason,omitempty"`
}

// Giỏ hàng không giữ hàng: tin có thể bị người khác mua trước, nên mỗi lần xem giỏ đều tính lại khả dụng.
func (s *Server) cartView(userID string) gin.H {
	items := []cartItem{}
	var total int64
	n := 0
	for _, l := range s.repo.Cart(userID) {
		it := cartItem{Listing: l, Available: l.Status == "active" && l.SellerID != userID}
		if !it.Available {
			it.Reason = map[string]string{"sold": "Đã bán", "removed": "Đã bị gỡ", "hidden": "Người bán đã ẩn"}[l.Status]
			if it.Reason == "" {
				it.Reason = "Không còn khả dụng"
			}
		} else {
			total += l.Price // giá luôn lấy từ server
			n++
		}
		items = append(items, it)
	}
	return gin.H{"items": items, "available_count": n, "total": total}
}

func (s *Server) getCart(c *gin.Context) { c.JSON(200, s.cartView(cur(c).ID)) }

func (s *Server) addToCart(c *gin.Context) {
	var r struct {
		ListingID string `json:"listing_id"`
	}
	if c.ShouldBindJSON(&r) != nil || r.ListingID == "" {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	u := cur(c)
	l, err := s.repo.Listing(r.ListingID)
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	if l.SellerID == u.ID {
		fail(c, 403, "own_listing", "Bạn không thể mua tin của chính mình.")
		return
	}
	if l.Status != "active" {
		fail(c, 409, "listing_unavailable", "Sản phẩm không còn khả dụng.")
		return
	}
	if err := s.repo.AddToCart(u.ID, l.ID); err != nil {
		fail(c, 500, "internal", "Không thêm được vào giỏ hàng.")
		return
	}
	c.JSON(200, s.cartView(u.ID))
}

func (s *Server) removeFromCart(c *gin.Context) {
	s.repo.RemoveFromCart(cur(c).ID, c.Param("listing_id"))
	c.JSON(200, s.cartView(cur(c).ID))
}

type checkoutReq struct {
	ReceiverName string `json:"receiver_name"`
	Phone        string `json:"phone"`
	Address      string `json:"address"`
}

// checkout: người mua bấm "Thanh toán". Tạo MỘT đơn "paid" cho mỗi tin còn bán, đổi tin sang "sold", làm trống
// giỏ, trong một giao dịch CSDL. Gửi lại cùng Idempotency-Key trả đúng kết quả cũ, không tạo đơn thứ hai.
func (s *Server) checkout(c *gin.Context) {
	var r checkoutReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	r.ReceiverName, r.Address = strings.TrimSpace(r.ReceiverName), strings.TrimSpace(r.Address)
	if r.ReceiverName == "" || r.Address == "" {
		fail(c, 422, "invalid_receiver", "Nhập đầy đủ họ tên và địa chỉ nhận hàng.")
		return
	}
	phone := strings.ReplaceAll(r.Phone, " ", "")
	if !phoneRe.MatchString(phone) {
		fail(c, 422, "invalid_phone", "Số điện thoại chưa đúng, ví dụ 0912345678.")
		return
	}
	key := strings.TrimSpace(c.GetHeader("Idempotency-Key"))
	if len(key) > 100 {
		fail(c, 422, "invalid_key", "Idempotency-Key tối đa 100 ký tự.")
		return
	}
	u := cur(c)
	view := s.cartView(u.ID)
	if len(view["items"].([]cartItem)) == 0 && key == "" {
		fail(c, 422, "cart_empty", "Giỏ hàng đang trống.")
		return
	}
	// Với key đã dùng, Checkout trả lại kết quả cũ; Charge chỉ chạy khi giỏ có hàng còn bán.
	method, ref := s.pay.Name(), ""
	if total, _ := view["total"].(int64); total > 0 {
		txn, err := s.pay.Charge(c.Request.Context(), payment.ChargeRequest{UserID: u.ID, Amount: total, Reference: key})
		if err != nil {
			log.Printf("thanh toán %s của %s: %v", method, u.ID, err)
			fail(c, 502, "payment_failed", "Thanh toán chưa thành công, bạn thử lại sau.")
			return
		}
		ref = txn
	}
	res, err := s.repo.Checkout(store.CheckoutInput{
		UserID: u.ID, Key: key, Method: method, PaymentRef: ref,
		ReceiverName: r.ReceiverName, Phone: phone, Address: r.Address,
	})
	switch {
	case errors.Is(err, store.ErrEmptyCart):
		fail(c, 422, "cart_empty", "Giỏ hàng đang trống.")
		return
	case errors.Is(err, store.ErrNothingToBuy):
		c.AbortWithStatusJSON(409, gin.H{"error": errBody(c, "nothing_available", "Không còn sản phẩm khả dụng trong giỏ."), "skipped": res.Skipped})
		return
	case err != nil:
		log.Printf("checkout của %s: %v", u.ID, err)
		fail(c, 500, "internal", "Lỗi hệ thống, vui lòng thử lại. Bạn có thể gửi lại an toàn.")
		return
	}
	if !res.Replayed { // gửi lại cùng key: không thông báo lần hai
		for _, o := range res.Orders {
			s.notify(o.SellerID, "order_paid", "Có đơn mới đã thanh toán", o.ListingTitle, "/orders/"+o.ID)
			s.notify(o.BuyerID, "order_paid", "Thanh toán thành công", o.ListingTitle, "/orders/"+o.ID)
		}
	}
	s.invalidateListings(c.Request.Context()) // tin vừa bán phải hiện "đã bán" ngay
	c.JSON(201, res)
}
