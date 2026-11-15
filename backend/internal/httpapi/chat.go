package httpapi

import (
	"log"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

// ownConversation lấy hội thoại mà người đang đăng nhập là một trong hai bên.
// Người ngoài nhận 403 và bị ghi log (QA-SE2).
func (s *Server) ownConversation(c *gin.Context) (store.Conversation, bool) {
	cv, err := s.repo.Conversation(c.Param("id"))
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy hội thoại.")
		return cv, false
	}
	u := cur(c)
	if cv.BuyerID != u.ID && cv.SellerID != u.ID {
		log.Printf("security: user %s truy cập hội thoại %s không thuộc về mình", u.ID, cv.ID)
		fail(c, 403, "forbidden", "Bạn không có quyền xem hội thoại này.")
		return cv, false
	}
	return cv, true
}

type openConvReq struct {
	ListingID string `json:"listing_id"`
}

// openConversation: người mua bấm "Nhắn tin" ở trang chi tiết; trả hội thoại có sẵn hoặc tạo mới.
func (s *Server) openConversation(c *gin.Context) {
	var r openConvReq
	if c.ShouldBindJSON(&r) != nil || r.ListingID == "" {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	l, err := s.repo.Listing(r.ListingID)
	if err != nil || (l.Status != "active" && l.Status != "sold") {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	if l.SellerID == cur(c).ID {
		fail(c, 422, "own_listing", "Bạn không thể nhắn tin cho chính tin của mình.")
		return
	}
	cv, err := s.repo.OpenConversation(l.ID, cur(c).ID)
	if err != nil {
		fail(c, 500, "internal", "Không mở được hội thoại.")
		return
	}
	c.JSON(200, cv)
}

func (s *Server) listConversations(c *gin.Context) {
	out := s.repo.ConversationsOf(cur(c).ID)
	if out == nil {
		out = []store.ConversationView{}
	}
	c.JSON(200, gin.H{"items": out})
}

// conversationMessages trả tin nhắn và đánh dấu đã đọc cho người xem.
func (s *Server) conversationMessages(c *gin.Context) {
	cv, ok := s.ownConversation(c)
	if !ok {
		return
	}
	msgs := s.repo.Messages(cv.ID, 200)
	if msgs == nil {
		msgs = []store.Message{}
	}
	s.repo.MarkConversationRead(cv.ID, cur(c).ID)
	c.JSON(200, gin.H{"conversation": cv, "items": msgs})
}

type sendMsgReq struct {
	Body string `json:"body"`
}

func (s *Server) sendMessage(c *gin.Context) {
	cv, ok := s.ownConversation(c)
	if !ok {
		return
	}
	u := cur(c)
	if !s.msgLim.Allow("msg:" + u.ID) {
		fail(c, 429, "rate_limited", "Bạn nhắn quá nhanh. Vui lòng đợi một chút.")
		return
	}
	var r sendMsgReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	r.Body = strings.TrimSpace(r.Body)
	if n := utf8.RuneCountInString(r.Body); n < 1 || n > 1000 {
		fail(c, 422, "invalid_message", "Tin nhắn cần từ 1 đến 1.000 ký tự.")
		return
	}
	msg, err := s.repo.AddMessage(store.Message{ConvID: cv.ID, SenderID: u.ID, Body: r.Body})
	if err != nil {
		fail(c, 500, "internal", "Không gửi được tin nhắn.")
		return
	}
	s.repo.MarkConversationRead(cv.ID, u.ID)
	to := cv.SellerID
	if u.ID == cv.SellerID {
		to = cv.BuyerID
	}
	s.notify(to, "message", "Tin nhắn mới từ "+u.Name, cv.ListingTitle, "/messages/"+cv.ID)
	c.JSON(201, msg)
}
