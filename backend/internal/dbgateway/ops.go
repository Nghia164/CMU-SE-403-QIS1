package dbgateway

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"masm/backend/internal/store"
)

type (
	pgxTx   = pgx.Tx
	pgxPool = *pgxpool.Pool
)

// Pool là kiểu pool truyền cho hàm đọc.
type Pool = pgxPool

const embeddingDim = 768

func isFK(err error) bool {
	var pe *pgconn.PgError
	return errors.As(err, &pe) && pe.Code == "23503"
}

func bad(c *gin.Context, code, msg string) { fail(c, 422, code, msg) }

func okLen(s string, min, max int) bool { n := utf8.RuneCountInString(s); return n >= min && n <= max }

/* ---------- Ghi ---------- */

type comparable struct {
	Source    string `json:"source"`
	Title     string `json:"title"`
	Price     int64  `json:"price"`
	Condition string `json:"condition"`
}

// POST /v1/comparables: lưu các tin giá tham khảo AI đã dùng cho một job.
func (s *Server) addComparables(c *gin.Context) {
	var in struct {
		AIJobID string       `json:"ai_job_id"`
		Items   []comparable `json:"items"`
	}
	if c.ShouldBindJSON(&in) != nil || !okLen(in.AIJobID, 1, 64) {
		bad(c, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	if len(in.Items) == 0 || len(in.Items) > 50 {
		bad(c, "invalid_items", "Cần từ 1 đến 50 mục.")
		return
	}
	for _, it := range in.Items {
		if !okLen(it.Source, 1, 40) || !okLen(it.Title, 1, 200) || it.Price <= 0 || it.Price > 10_000_000_000 || !okLen(it.Condition, 0, 20) {
			bad(c, "invalid_item", "Một mục có nguồn, tiêu đề, giá hoặc tình trạng không hợp lệ.")
			return
		}
	}
	if !s.write(c, func(ctx context.Context, tx pgxTx) error {
		for _, it := range in.Items {
			if _, err := tx.Exec(ctx, `insert into comparables (id,ai_job_id,source,title,price,condition) values ($1,$2,$3,$4,$5,$6)`,
				store.NewID("cmp_"), in.AIJobID, it.Source, it.Title, it.Price, it.Condition); err != nil {
				return err
			}
		}
		return nil
	}) {
		return
	}
	c.JSON(201, gin.H{"saved": len(in.Items)})
}

// POST /v1/suggestions: lưu gợi ý AI đã đưa cho người bán (lịch sử gợi ý).
func (s *Server) addSuggestion(c *gin.Context) {
	var in struct {
		AIJobID   string          `json:"ai_job_id"`
		ListingID string          `json:"listing_id"`
		Suggested json.RawMessage `json:"suggested"`
	}
	if c.ShouldBindJSON(&in) != nil || !okLen(in.AIJobID, 1, 64) || !okLen(in.ListingID, 0, 64) {
		bad(c, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	var obj map[string]any
	if len(in.Suggested) == 0 || len(in.Suggested) > 64<<10 || json.Unmarshal(in.Suggested, &obj) != nil || obj == nil {
		bad(c, "invalid_suggested", "`suggested` phải là một đối tượng JSON, tối đa 64 KB.")
		return
	}
	var listing *string
	if in.ListingID != "" {
		listing = &in.ListingID
	}
	id := store.NewID("sg_")
	if !s.write(c, func(ctx context.Context, tx pgxTx) error {
		_, err := tx.Exec(ctx, `insert into suggestion_history (id,ai_job_id,listing_id,suggested) values ($1,$2,$3,$4::jsonb)`,
			id, in.AIJobID, listing, string(in.Suggested))
		return err
	}) {
		return
	}
	c.JSON(201, gin.H{"id": id})
}

func vectorLiteral(v []float64) (string, bool) {
	if len(v) != embeddingDim {
		return "", false
	}
	var b strings.Builder
	b.WriteByte('[')
	for i, x := range v {
		if math.IsNaN(x) || math.IsInf(x, 0) {
			return "", false
		}
		if i > 0 {
			b.WriteByte(',')
		}
		b.WriteString(strconv.FormatFloat(x, 'g', -1, 32))
	}
	b.WriteByte(']')
	return b.String(), true
}

// PUT /v1/listings/:id/embedding: lưu vector 768 chiều của tin (để tìm tin tương tự).
func (s *Server) setEmbedding(c *gin.Context) {
	var in struct {
		Embedding []float64 `json:"embedding"`
	}
	lit, ok := "", false
	if c.ShouldBindJSON(&in) == nil {
		lit, ok = vectorLiteral(in.Embedding)
	}
	if !ok {
		bad(c, "invalid_embedding", "`embedding` cần đúng 768 số hữu hạn.")
		return
	}
	id := c.Param("id")
	if !s.write(c, func(ctx context.Context, tx pgxTx) error {
		tag, err := tx.Exec(ctx, `update listings set embedding=$2::vector where id=$1`, id, lit)
		if err == nil && tag.RowsAffected() == 0 {
			return store.ErrNotFound
		}
		return err
	}) {
		return
	}
	c.Status(204)
}

/* ---------- Đọc ---------- */

// GET /v1/listings/pending-embedding?limit=50: tin đang bán hoặc đã bán chưa có embedding, mới nhất trước.
// AI Service dùng để sinh bù cho tin đăng trước khi có pipeline hoặc lần sinh trước thất bại (B10).
func (s *Server) pendingEmbeddings(c *gin.Context) {
	limit, err := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if err != nil || limit < 1 || limit > 100 {
		bad(c, "invalid_query", "`limit` cần từ 1 đến 100.")
		return
	}
	type row struct {
		ID          string   `json:"id"`
		Title       string   `json:"title"`
		Description string   `json:"description"`
		Category    string   `json:"category"`
		Condition   string   `json:"condition"`
		Hashtags    []string `json:"hashtags"`
	}
	out := []row{}
	if !s.read(c, func(ctx context.Context, p pgxPool) error {
		out = out[:0]
		rows, err := p.Query(ctx, `select id,title,description,category,condition,hashtags from listings
		  where embedding is null and status in ('active','sold') order by created_at desc limit $1`, limit)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var r row
			if err := rows.Scan(&r.ID, &r.Title, &r.Description, &r.Category, &r.Condition, &r.Hashtags); err != nil {
				return err
			}
			if r.Hashtags == nil {
				r.Hashtags = []string{}
			}
			out = append(out, r)
		}
		return rows.Err()
	}) {
		return
	}
	c.JSON(200, gin.H{"items": out})
}

// GET /v1/price-stats?category=xe&q=xe dap: thống kê giá các tin gần đây (180 ngày) để AI định giá.
func (s *Server) priceStats(c *gin.Context) {
	cat, q := c.Query("category"), store.Fold(strings.TrimSpace(c.Query("q")))
	if !okLen(cat, 1, 40) || !okLen(q, 0, 100) {
		bad(c, "invalid_query", "Cần `category` (1 đến 40 ký tự); `q` tối đa 100 ký tự.")
		return
	}
	var n int
	var min, max, p25, med, p75, avg *float64
	if !s.read(c, func(ctx context.Context, p pgxPool) error {
		return p.QueryRow(ctx, `select count(*), min(price), max(price),
		    percentile_cont(0.25) within group (order by price), percentile_cont(0.5) within group (order by price),
		    percentile_cont(0.75) within group (order by price), avg(price)
		  from listings
		  where category=$1 and status in ('active','sold') and created_at > now() - interval '180 days'
		    and ($2 = '' or strpos(search_text, $2) > 0)`, cat, q).Scan(&n, &min, &max, &p25, &med, &p75, &avg)
	}) {
		return
	}
	c.JSON(200, gin.H{"category": cat, "count": n, "min": min, "p25": p25, "median": med, "p75": p75, "max": max, "avg": avg})
}

// POST /v1/listings/similar: tìm tin tương tự theo vector (khoảng cách cosine).
func (s *Server) similar(c *gin.Context) {
	var in struct {
		Embedding []float64 `json:"embedding"`
		Category  string    `json:"category"`
		Limit     int       `json:"limit"`
	}
	lit, ok := "", false
	if c.ShouldBindJSON(&in) == nil {
		lit, ok = vectorLiteral(in.Embedding)
	}
	if !ok || !okLen(in.Category, 0, 40) {
		bad(c, "invalid_embedding", "`embedding` cần đúng 768 số hữu hạn.")
		return
	}
	if in.Limit <= 0 {
		in.Limit = 10
	}
	if in.Limit > 20 {
		in.Limit = 20
	}
	type row struct {
		ID        string  `json:"id"`
		Title     string  `json:"title"`
		Price     int64   `json:"price"`
		Condition string  `json:"condition"`
		Category  string  `json:"category"`
		Distance  float64 `json:"distance"`
	}
	out := []row{}
	if !s.read(c, func(ctx context.Context, p pgxPool) error {
		out = out[:0]
		rows, err := p.Query(ctx, `select id,title,price,condition,category,(embedding <=> $1::vector)::float8
		  from listings where embedding is not null and status in ('active','sold') and ($2 = '' or category = $2)
		  order by embedding <=> $1::vector limit $3`, lit, in.Category, in.Limit)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var r row
			if err := rows.Scan(&r.ID, &r.Title, &r.Price, &r.Condition, &r.Category, &r.Distance); err != nil {
				return err
			}
			out = append(out, r)
		}
		return rows.Err()
	}) {
		return
	}
	c.JSON(200, gin.H{"items": out})
}

// GET /v1/ai-jobs/:id: trạng thái job (không lộ seller_id).
func (s *Server) getJob(c *gin.Context) {
	id := c.Param("id")
	var status, errMsg string
	var progress int
	var result []byte
	if !s.read(c, func(ctx context.Context, p pgxPool) error {
		err := p.QueryRow(ctx, `select status,progress,error,result from ai_jobs where id=$1`, id).Scan(&status, &progress, &errMsg, &result)
		if errors.Is(err, pgx.ErrNoRows) {
			return store.ErrNotFound
		}
		return err
	}) {
		return
	}
	var res any
	if len(result) > 0 {
		_ = json.Unmarshal(result, &res)
	}
	c.JSON(200, gin.H{"id": id, "status": status, "progress": progress, "error": errMsg, "result": res})
}
