package httpapi

import (
	"encoding/csv"
	"math"
	"sort"
	"strconv"

	"github.com/gin-gonic/gin"
)

// Chất lượng gợi ý giá của AI trên dữ liệu thật (B14). Hai tín hiệu khác nhau:
//   - Mức chấp nhận: người bán có giữ giá AI đề xuất không (|giá niêm yết - giá tối ưu AI| / giá tối ưu AI).
//   - Độ chính xác: giá tối ưu AI so với giá bán thực (số tiền của đơn) của các tin đã bán.
// Lưu ý: thanh toán là giả lập và không có thương lượng giá, nên "giá bán thực" thường bằng giá niêm yết cuối;
// vì vậy độ chính xác trong bản demo là tín hiệu yếu. Xem docs/AI-EVALUATION.md.

type errStats struct {
	N        int     `json:"n"`
	MAPE     float64 `json:"mape"`      // trung bình sai số tuyệt đối theo phần trăm, 0 đến 1
	MdAPE    float64 `json:"mdape"`     // trung vị sai số tuyệt đối theo phần trăm
	Bias     float64 `json:"bias"`      // trung bình sai số có dấu; dương = AI đề xuất cao hơn thực tế
	Within10 float64 `json:"within_10"` // tỉ lệ có sai số không quá 10%
	Within20 float64 `json:"within_20"`
}

func summarizeErrors(signed []float64) errStats {
	if len(signed) == 0 {
		return errStats{}
	}
	abs := make([]float64, len(signed))
	var sum, bias float64
	var w10, w20 int
	for i, e := range signed {
		abs[i] = math.Abs(e)
		sum += abs[i]
		bias += e
		if abs[i] <= 0.10 {
			w10++
		}
		if abs[i] <= 0.20 {
			w20++
		}
	}
	sort.Float64s(abs)
	md := abs[len(abs)/2]
	if len(abs)%2 == 0 {
		md = (abs[len(abs)/2-1] + abs[len(abs)/2]) / 2
	}
	n := float64(len(signed))
	return errStats{N: len(signed), MAPE: round4(sum / n), MdAPE: round4(md), Bias: round4(bias / n), Within10: round4(float64(w10) / n), Within20: round4(float64(w20) / n)}
}

func round4(x float64) float64 { return math.Round(x*10000) / 10000 }

type confBucket struct {
	Label string   `json:"label"`
	Stats errStats `json:"stats"`
}

func (s *Server) adminAIQuality(c *gin.Context) {
	samples := s.repo.AIPriceSamples()
	if c.Query("format") == "csv" { // để chạy bộ công cụ ở Ai-service/eval (chế độ recorded)
		c.Header("Content-Type", "text/csv; charset=utf-8")
		w := csv.NewWriter(c.Writer)
		_ = w.Write([]string{"id", "category", "condition", "ai_quick", "ai_optimal", "ai_confidence", "listing_price", "actual_price"})
		for _, p := range samples {
			_ = w.Write([]string{p.ListingID, p.Category, p.Condition, strconv.FormatInt(p.AIQuick, 10), strconv.FormatInt(p.AIOptimal, 10),
				strconv.Itoa(p.AIConfidence), strconv.FormatInt(p.ListingPrice, 10), strconv.FormatInt(p.SoldAmount, 10)})
		}
		w.Flush()
		return
	}
	var priced, sold int
	var adoption, accuracy []float64
	var within5 int
	buckets := []struct {
		label  string
		lo, hi int
		errs   []float64
	}{{"dưới 50", 0, 50, nil}, {"50 đến 69", 50, 70, nil}, {"70 trở lên", 70, 101, nil}}
	for _, p := range samples {
		if p.AIOptimal <= 0 {
			continue // AI không đề xuất giá (thiếu dữ liệu): không có gì để so
		}
		priced++
		if p.ListingPrice > 0 {
			d := float64(p.ListingPrice-p.AIOptimal) / float64(p.AIOptimal)
			adoption = append(adoption, d)
			if math.Abs(d) <= 0.05 {
				within5++
			}
		}
		if p.SoldAmount > 0 {
			sold++
			e := float64(p.AIOptimal-p.SoldAmount) / float64(p.SoldAmount)
			accuracy = append(accuracy, e)
			for i := range buckets {
				if p.AIConfidence >= buckets[i].lo && p.AIConfidence < buckets[i].hi {
					buckets[i].errs = append(buckets[i].errs, e)
				}
			}
		}
	}
	cal := []confBucket{}
	for _, b := range buckets {
		cal = append(cal, confBucket{b.label, summarizeErrors(b.errs)})
	}
	share5 := 0.0
	if len(adoption) > 0 {
		share5 = round4(float64(within5) / float64(len(adoption)))
	}
	c.JSON(200, gin.H{
		"ai_listings":       len(samples),
		"with_price":        priced,
		"price_coverage":    ratio(priced, len(samples)),
		"sold":              sold,
		"adoption":          summarizeErrors(adoption),
		"adoption_within_5": share5,
		"accuracy":          summarizeErrors(accuracy),
		"calibration":       cal,
		"note":              "Thanh toán giả lập, không thương lượng giá: giá bán thực thường bằng giá niêm yết cuối, nên accuracy là tín hiệu yếu.",
	})
}

func ratio(a, b int) float64 {
	if b == 0 {
		return 0
	}
	return round4(float64(a) / float64(b))
}

