package ai

import "net/http"

// send gửi yêu cầu qua ngắt mạch (internal/breaker, G9): sau 5 lỗi liên tiếp thì từ chối ngay 30 giây.
// Lỗi mạng và 5xx tính là lỗi; 4xx là lỗi của người gọi nên không làm ngắt mạch.
func (c *HTTPClient) send(req *http.Request) (*http.Response, error) {
	if c.br != nil && !c.br.Allow() {
		return nil, errCircuitOpen
	}
	resp, err := c.HTTP.Do(req)
	if c.br != nil {
		c.br.Record(err == nil && resp.StatusCode < 500)
	}
	return resp, err
}
