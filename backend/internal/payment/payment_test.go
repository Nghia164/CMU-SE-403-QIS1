package payment

import (
	"context"
	"strings"
	"testing"
)

func TestDemoCharge(t *testing.T) {
	var p Provider = Demo{}
	if p.Name() != "demo" {
		t.Fatal(p.Name())
	}
	id, err := p.Charge(context.Background(), ChargeRequest{UserID: "u", Amount: 1000})
	if err != nil || !strings.HasPrefix(id, "demo-") {
		t.Fatalf("%q %v", id, err)
	}
	id2, _ := p.Charge(context.Background(), ChargeRequest{UserID: "u", Amount: 1000})
	if id == id2 {
		t.Fatal("mã giao dịch phải khác nhau")
	}
	if _, err := p.Charge(context.Background(), ChargeRequest{Amount: 0}); err != ErrInvalidAmount {
		t.Fatalf("số tiền 0 phải bị từ chối: %v", err)
	}
}
