package httpapi

import (
	"context"
	"errors"
	"testing"

	"masm/backend/internal/payment"
)

// QA-M2 (H7): thay PaymentProvider bằng một cài đặt khác chỉ cần SetPayment, không sửa checkout hay store.
type recordingPay struct{ calls []payment.ChargeRequest }

func (*recordingPay) Name() string { return "recording" }
func (p *recordingPay) Charge(_ context.Context, r payment.ChargeRequest) (string, error) {
	p.calls = append(p.calls, r)
	return "rec-1", nil
}

type failingPay struct{}

func (failingPay) Name() string { return "failing" }
func (failingPay) Charge(context.Context, payment.ChargeRequest) (string, error) {
	return "", errors.New("cổng từ chối")
}

func TestPaymentProviderIsSwappable(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	rec := &recordingPay{}
	e.srv.SetPayment(rec)
	lid := e.newListing(seller, "Tin thử đổi cổng thanh toán")
	o := e.buy(buyer, lid, "swap-1")
	if len(rec.calls) != 1 || rec.calls[0].Amount != 500000 || rec.calls[0].UserID == "" {
		t.Fatalf("provider mới không được gọi đúng: %+v", rec.calls)
	}
	if o["status"] != "paid" {
		t.Fatalf("đơn: %v", o)
	}
	// cổng từ chối: không tạo đơn, tin không bị bán
	e.srv.SetPayment(failingPay{})
	l2 := e.newListing(seller, "Tin thử cổng từ chối")
	e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": l2})
	c, _ := e.doKey("POST", "/api/v1/cart/checkout", buyer, "swap-2", map[string]any{"receiver_name": "A", "phone": "0912345678", "address": "1 B"})
	if c != 502 {
		t.Fatalf("cổng từ chối phải 502, được %d", c)
	}
	if _, l := e.do("GET", "/api/v1/listings/"+l2, "", nil); l["status"] != "active" {
		t.Fatalf("tin bị bán dù thanh toán thất bại: %v", l)
	}
}
