package httpapi

import (
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

// Đơn hàng được tạo ở bước thanh toán giỏ hàng (cart.go) với trạng thái "paid".
// Luồng trạng thái: paid -> shipping (người bán) -> delivered (người mua xác nhận đã nhận).
// Không có hủy đơn, hoàn tiền (ngoài phạm vi).

func (s *Server) listOrders(c *gin.Context) {
	out := s.repo.OrdersOfUser(cur(c).ID)
	c.JSON(200, gin.H{"items": out, "total": len(out)})
}

// ownOrder chỉ cho người mua, người bán của đơn hoặc admin xem; còn lại trả 404 để không lộ đơn tồn tại.
func (s *Server) ownOrder(c *gin.Context) (store.Order, bool) {
	o, err := s.repo.Order(c.Param("id"))
	u := cur(c)
	if err != nil || (o.BuyerID != u.ID && o.SellerID != u.ID && u.Role != store.RoleAdmin) {
		fail(c, 404, "not_found", "Không tìm thấy đơn hàng.")
		return o, false
	}
	return o, true
}

func (s *Server) getOrder(c *gin.Context) {
	if o, ok := s.ownOrder(c); ok {
		c.JSON(200, o)
	}
}

func (s *Server) shipOrder(c *gin.Context) {
	o, ok := s.ownOrder(c)
	if !ok {
		return
	}
	if o.SellerID != cur(c).ID || o.Status != "paid" {
		fail(c, 409, "invalid_state", "Chỉ người bán mới giao được đơn đã thanh toán.")
		return
	}
	o.Status = "shipping"
	o.Events["shipping"] = time.Now()
	_ = s.repo.UpdateOrder(o)
	s.notify(o.BuyerID, "order_shipped", "Đơn hàng đang được giao", o.ListingTitle, "/orders/"+o.ID)
	c.JSON(200, o)
}

func (s *Server) confirmReceived(c *gin.Context) {
	o, ok := s.ownOrder(c)
	if !ok {
		return
	}
	if o.BuyerID != cur(c).ID || o.Status != "shipping" {
		fail(c, 409, "invalid_state", "Chỉ người mua xác nhận được khi đơn đang giao.")
		return
	}
	o.Status = "delivered"
	o.Events["delivered"] = time.Now()
	_ = s.repo.UpdateOrder(o)
	s.notify(o.SellerID, "order_delivered", "Người mua đã nhận hàng", o.ListingTitle, "/orders/"+o.ID)
	c.JSON(200, o)
}
