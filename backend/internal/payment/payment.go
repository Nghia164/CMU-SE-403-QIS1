// Package payment: ranh giới với dịch vụ thanh toán (interface Provider, QA-M2).
//
// Phạm vi đồ án (docs/PLAN.md mục 1 và 8): thanh toán là GIẢ LẬP. Người mua bấm "Thanh toán" là xong; không có
// cổng thật, không nhập thẻ, không hoàn tiền, không hủy đơn. Muốn nối VNPay/MoMo sau này, chỉ cần cài thêm một
// Provider và truyền vào httpapi.New; luồng giỏ hàng và đơn hàng không phải sửa.
package payment

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
)

var ErrInvalidAmount = errors.New("số tiền không hợp lệ")

type ChargeRequest struct {
	UserID    string
	Amount    int64  // VND, do server tính từ giỏ hàng
	Reference string // idempotency key của lần thanh toán (có thể rỗng)
}

// Provider thu tiền cho một lần thanh toán và trả mã giao dịch.
type Provider interface {
	Name() string
	Charge(ctx context.Context, r ChargeRequest) (txnID string, err error)
}

// Demo luôn thành công và không xử lý tiền thật.
type Demo struct{}

func (Demo) Name() string { return "demo" }

func (Demo) Charge(_ context.Context, r ChargeRequest) (string, error) {
	if r.Amount <= 0 {
		return "", ErrInvalidAmount
	}
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return "demo-" + hex.EncodeToString(b), nil
}
