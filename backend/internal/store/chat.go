package store

import (
	"sort"
	"time"
)

// Conversation là hội thoại riêng của một cặp (tin, người mua). Người bán là chủ tin (US-8.4).
type Conversation struct {
	ID           string    `json:"id"`
	ListingID    string    `json:"listing_id"`
	ListingTitle string    `json:"listing_title"`
	BuyerID      string    `json:"buyer_id"`
	SellerID     string    `json:"seller_id"`
	LastMessage  string    `json:"last_message"`
	UpdatedAt    time.Time `json:"updated_at"`
	CreatedAt    time.Time `json:"created_at"`
}

// ConversationView là hội thoại kèm số tin chưa đọc của người đang xem.
type ConversationView struct {
	Conversation
	Unread int `json:"unread"`
}

type Message struct {
	ID        string    `json:"id"`
	ConvID    string    `json:"conversation_id"`
	SenderID  string    `json:"sender_id"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"created_at"`
}

// OpenConversation trả hội thoại của (tin, người mua), tạo mới nếu chưa có.
func (m *Memory) OpenConversation(listingID, buyerID string) (Conversation, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	l, ok := m.listing[listingID]
	if !ok {
		return Conversation{}, ErrNotFound
	}
	for _, c := range m.convs {
		if c.ListingID == listingID && c.BuyerID == buyerID {
			return c, nil
		}
	}
	if m.convs == nil {
		m.convs = map[string]Conversation{}
	}
	now := time.Now()
	c := Conversation{ID: NewID("c_"), ListingID: listingID, ListingTitle: l.Title, BuyerID: buyerID, SellerID: l.SellerID, UpdatedAt: now, CreatedAt: now}
	m.convs[c.ID] = c
	return c, nil
}

func (m *Memory) Conversation(id string) (Conversation, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	c, ok := m.convs[id]
	if !ok {
		return Conversation{}, ErrNotFound
	}
	return c, nil
}

func (m *Memory) ConversationsOf(userID string) []ConversationView {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []ConversationView
	for _, c := range m.convs {
		if c.BuyerID != userID && c.SellerID != userID {
			continue
		}
		v := ConversationView{Conversation: c}
		seen := m.reads[c.ID+"|"+userID]
		for _, msg := range m.msgs[c.ID] {
			if msg.SenderID != userID && msg.CreatedAt.After(seen) {
				v.Unread++
			}
		}
		out = append(out, v)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].UpdatedAt.After(out[j].UpdatedAt) })
	return out
}

func (m *Memory) AddMessage(msg Message) (Message, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	c, ok := m.convs[msg.ConvID]
	if !ok {
		return Message{}, ErrNotFound
	}
	if m.msgs == nil {
		m.msgs = map[string][]Message{}
	}
	msg.ID = NewID("m_")
	if msg.CreatedAt.IsZero() {
		msg.CreatedAt = time.Now()
	}
	m.msgs[c.ID] = append(m.msgs[c.ID], msg)
	c.LastMessage, c.UpdatedAt = msg.Body, msg.CreatedAt
	m.convs[c.ID] = c
	return msg, nil
}

// Messages trả tối đa limit tin nhắn mới nhất của hội thoại, theo thứ tự thời gian tăng dần.
func (m *Memory) Messages(convID string, limit int) []Message {
	m.mu.RLock()
	defer m.mu.RUnlock()
	all := m.msgs[convID]
	if len(all) > limit {
		all = all[len(all)-limit:]
	}
	return append([]Message(nil), all...)
}

func (m *Memory) MarkConversationRead(convID, userID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.reads == nil {
		m.reads = map[string]time.Time{}
	}
	m.reads[convID+"|"+userID] = time.Now()
}

const convCols = `id,listing_id,listing_title,buyer_id,seller_id,last_message,updated_at,created_at`

func (p *Postgres) OpenConversation(listingID, buyerID string) (Conversation, error) {
	c, cancel := ctx()
	defer cancel()
	var cv Conversation
	err := p.pool.QueryRow(c, `insert into conversations (id,listing_id,listing_title,buyer_id,seller_id)
	  select $1,l.id,l.title,$3,l.seller_id from listings l where l.id=$2
	  on conflict (listing_id,buyer_id) do update set listing_title=excluded.listing_title
	  returning `+convCols, NewID("c_"), listingID, buyerID).
		Scan(&cv.ID, &cv.ListingID, &cv.ListingTitle, &cv.BuyerID, &cv.SellerID, &cv.LastMessage, &cv.UpdatedAt, &cv.CreatedAt)
	return cv, mapErr(err)
}

func (p *Postgres) Conversation(id string) (Conversation, error) {
	c, cancel := ctx()
	defer cancel()
	var cv Conversation
	err := p.pool.QueryRow(c, `select `+convCols+` from conversations where id=$1`, id).
		Scan(&cv.ID, &cv.ListingID, &cv.ListingTitle, &cv.BuyerID, &cv.SellerID, &cv.LastMessage, &cv.UpdatedAt, &cv.CreatedAt)
	return cv, mapErr(err)
}

func (p *Postgres) ConversationsOf(userID string) []ConversationView {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `select `+convCols+`,
	  (select count(*) from messages m where m.conversation_id=conversations.id and m.sender_id<>$1
	     and m.created_at > coalesce((select r.last_read_at from conversation_reads r where r.conversation_id=conversations.id and r.user_id=$1), timestamptz 'epoch'))
	  from conversations where buyer_id=$1 or seller_id=$1 order by updated_at desc limit 100`, userID)
	if err != nil {
		logErr("ConversationsOf", err)
		return nil
	}
	defer rows.Close()
	var out []ConversationView
	for rows.Next() {
		var v ConversationView
		if rows.Scan(&v.ID, &v.ListingID, &v.ListingTitle, &v.BuyerID, &v.SellerID, &v.LastMessage, &v.UpdatedAt, &v.CreatedAt, &v.Unread) == nil {
			out = append(out, v)
		}
	}
	return out
}

func (p *Postgres) AddMessage(msg Message) (Message, error) {
	c, cancel := ctx()
	defer cancel()
	msg.ID = NewID("m_")
	tx, err := p.pool.Begin(c)
	if err != nil {
		return Message{}, mapErr(err)
	}
	defer tx.Rollback(c)
	if err := tx.QueryRow(c, `insert into messages (id,conversation_id,sender_id,body,created_at) values ($1,$2,$3,$4,coalesce($5::timestamptz, now())) returning created_at`,
		msg.ID, msg.ConvID, msg.SenderID, msg.Body, nullTime(msg.CreatedAt)).Scan(&msg.CreatedAt); err != nil {
		return Message{}, mapErr(err)
	}
	if _, err := tx.Exec(c, `update conversations set last_message=$2, updated_at=$3 where id=$1`, msg.ConvID, msg.Body, msg.CreatedAt); err != nil {
		return Message{}, mapErr(err)
	}
	return msg, mapErr(tx.Commit(c))
}

func (p *Postgres) Messages(convID string, limit int) []Message {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `select id,conversation_id,sender_id,body,created_at from (
	  select * from messages where conversation_id=$1 order by created_at desc limit $2) t order by created_at asc`, convID, limit)
	if err != nil {
		logErr("Messages", err)
		return nil
	}
	defer rows.Close()
	var out []Message
	for rows.Next() {
		var m Message
		if rows.Scan(&m.ID, &m.ConvID, &m.SenderID, &m.Body, &m.CreatedAt) == nil {
			out = append(out, m)
		}
	}
	return out
}

func (p *Postgres) MarkConversationRead(convID, userID string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `insert into conversation_reads (conversation_id,user_id,last_read_at) values ($1,$2,now())
	  on conflict (conversation_id,user_id) do update set last_read_at=now()`, convID, userID)
	logErr("MarkConversationRead", err)
}
