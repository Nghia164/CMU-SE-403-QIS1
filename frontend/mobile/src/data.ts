/**
 * Lớp dữ liệu của app: gọi Backend qua @masm/api-client. Không giữ type riêng (xem README: đổi API thì sửa docs/openapi.yaml).
 * Mỗi hàm ném ApiError (thông điệp tiếng Việt từ backend) hoặc TypeError khi mất mạng; `errorMessage` đổi cả hai thành chữ hiển thị.
 */
import type { AIJob, AIResult, Cart, Conversation, ConversationView, Draft, Listing, Message, Notification, Order, Review, Schemas } from "@masm/api-client";
import { ApiError, api, unwrap } from "./api";
import { checkPhoto, type PickedPhoto } from "./sell";

export type { AIJob, AIResult, Cart, Conversation, ConversationView, Draft, Listing, Message, Notification, Order, Review };
export type Category = Schemas["Category"];
export type PublicProfile = Schemas["PublicProfile"];
export type AIProduct = Schemas["AIProduct"];
export type SortKey = "newest" | "price_asc" | "price_desc";

/* ---------- Danh mục tin ---------- */
export interface ListingQuery {
  q?: string; cat?: string; sort?: SortKey; condition?: string; priceMin?: number; priceMax?: number; page?: number;
}
export const PAGE_SIZE = 20;
export interface ListingPage { items: Listing[]; total: number; page: number }

export async function listListings(p: ListingQuery = {}): Promise<ListingPage> {
  const page = p.page && p.page > 0 ? p.page : 1;
  const r = unwrap(
    await api.GET("/listings", {
      params: {
        query: {
          q: p.q?.trim() || undefined,
          cat: p.cat && p.cat !== "all" ? p.cat : undefined,
          sort: p.sort && p.sort !== "newest" ? p.sort : undefined,
          condition: (p.condition || undefined) as never,
          price_min: p.priceMin || undefined,
          price_max: p.priceMax || undefined,
          page,
          page_size: PAGE_SIZE,
        },
      },
    }),
  );
  return { items: r.items ?? [], total: r.total ?? 0, page: r.page ?? page };
}

export async function listCategories(): Promise<Category[]> {
  return unwrap(await api.GET("/categories")) ?? [];
}

export async function getListing(id: string): Promise<Listing | null> {
  const r = await api.GET("/listings/{id}", { params: { path: { id } } });
  if (r.response.status === 404) return null;
  return unwrap(r);
}

export async function publicProfile(id: string): Promise<PublicProfile | null> {
  const r = await api.GET("/users/{id}/profile", { params: { path: { id } } });
  if (r.response.status === 404) return null;
  return unwrap(r);
}

/* ---------- Yêu thích ---------- */
export async function listFavorites(): Promise<Listing[]> {
  return unwrap(await api.GET("/favorites")).items ?? [];
}
export async function addFavorite(id: string): Promise<void> {
  unwrap(await api.PUT("/favorites/{listing_id}", { params: { path: { listing_id: id } } }));
}
export async function removeFavorite(id: string): Promise<void> {
  unwrap(await api.DELETE("/favorites/{listing_id}", { params: { path: { listing_id: id } } }));
}

/* ---------- Giỏ hàng và đơn ---------- */
export const getCart = async (): Promise<Cart> => unwrap(await api.GET("/cart"));
export const addToCart = async (listingId: string): Promise<Cart> => unwrap(await api.POST("/cart/items", { body: { listing_id: listingId } }));
export const removeFromCart = async (listingId: string): Promise<Cart> =>
  unwrap(await api.DELETE("/cart/items/{listing_id}", { params: { path: { listing_id: listingId } } }));

export interface Receiver { receiver_name: string; phone: string; address: string }
export async function checkout(body: Receiver, idempotencyKey: string) {
  return unwrap(await api.POST("/cart/checkout", { body, headers: { "Idempotency-Key": idempotencyKey } }));
}

export async function listOrders(): Promise<Order[]> {
  return unwrap(await api.GET("/orders")).items ?? [];
}
export const getOrder = async (id: string): Promise<Order> => unwrap(await api.GET("/orders/{id}", { params: { path: { id } } }));
export const shipOrder = async (id: string): Promise<Order> => unwrap(await api.POST("/orders/{id}/ship", { params: { path: { id } } }));
export const confirmReceived = async (id: string): Promise<Order> =>
  unwrap(await api.POST("/orders/{id}/confirm-received", { params: { path: { id } } }));

export async function orderReview(id: string): Promise<Review | null> {
  const r = await api.GET("/orders/{id}/review", { params: { path: { id } } });
  if (r.response.status === 404) return null;
  return unwrap(r);
}
export const createReview = async (orderId: string, rating: number, comment: string): Promise<Review> =>
  unwrap(await api.POST("/orders/{id}/review", { params: { path: { id: orderId } }, body: { rating, comment: comment.trim() || undefined } }));

/* ---------- Báo cáo ---------- */
export async function report(targetType: "listing" | "user", targetId: string, reason: string): Promise<void> {
  unwrap(await api.POST("/reports", { body: { target_type: targetType, target_id: targetId, reason: reason.trim() } }));
}

/* ---------- Nhắn tin ---------- */
export async function listConversations(): Promise<ConversationView[]> {
  return unwrap(await api.GET("/conversations")).items ?? [];
}
export const openConversation = async (listingId: string): Promise<Conversation> =>
  unwrap(await api.POST("/conversations", { body: { listing_id: listingId } }));
export async function conversationMessages(id: string): Promise<{ conversation?: Conversation; items: Message[] }> {
  const r = unwrap(await api.GET("/conversations/{id}/messages", { params: { path: { id } } }));
  return { conversation: r.conversation, items: r.items ?? [] };
}
export const sendMessage = async (id: string, body: string): Promise<Message> =>
  unwrap(await api.POST("/conversations/{id}/messages", { params: { path: { id } }, body: { body: body.trim() } }));

/* ---------- Thông báo ---------- */
export async function listNotifications(): Promise<{ items: Notification[]; unread: number }> {
  const r = unwrap(await api.GET("/notifications"));
  return { items: r.items ?? [], unread: r.unread ?? 0 };
}
export const markNotificationRead = async (id: string): Promise<void> => {
  unwrap(await api.POST("/notifications/{id}/read", { params: { path: { id } } }));
};
export const markAllNotificationsRead = async (): Promise<void> => {
  unwrap(await api.POST("/notifications/read-all"));
};

/* ---------- Hồ sơ ---------- */
export interface ProfileEdit { name: string; phone: string; address: string; bio: string }
export const updateMe = async (p: ProfileEdit) => unwrap(await api.PATCH("/me", { body: p }));

/* ---------- Người bán: tin của tôi, nháp ---------- */
export async function myListings(): Promise<Listing[]> {
  return unwrap(await api.GET("/me/listings", { params: { query: { status: "all" } } })).items ?? [];
}
export async function setListingHidden(id: string, hide: boolean): Promise<void> {
  unwrap(await api.POST(hide ? "/listings/{id}/hide" : "/listings/{id}/unhide", { params: { path: { id } } }));
}
export async function listDrafts(): Promise<Draft[]> {
  return unwrap(await api.GET("/drafts")).items ?? [];
}
export async function saveDraft(id: string | null, body: { job_id?: string; image_keys: string[]; ai?: unknown; form: unknown }): Promise<string> {
  if (id) {
    unwrap(await api.PUT("/drafts/{id}", { params: { path: { id } }, body: body as never }));
    return id;
  }
  return unwrap(await api.POST("/drafts", { body: body as never })).id ?? "";
}
export async function deleteDraft(id: string): Promise<void> {
  await api.DELETE("/drafts/{id}", { params: { path: { id } } });
}

/* ---------- AI: tải ảnh, job, hạn mức ---------- */
export interface Quota { used: number; limit: number; remaining: number; resets_at?: string }
export async function getQuota(): Promise<Quota | null> {
  const r = await api.GET("/me/ai-quota");
  if (!r.response.ok || !r.data) return null;
  const d = r.data;
  return { used: d.used ?? 0, limit: d.limit ?? 0, remaining: d.remaining ?? 0, resets_at: d.resets_at };
}

/** Tải một ảnh lên R2 (presign, PUT, complete) và trả về key để gửi vào /ai/jobs. Cùng quy trình với web (lib/ai.ts). */
export async function uploadPhoto(p: PickedPhoto): Promise<string> {
  const bad = checkPhoto(p);
  if (bad) throw new ApiError(422, "invalid_image", bad);
  const blob = await (await fetch(p.uri)).blob();
  const type = (p.mimeType ?? blob.type) as "image/jpeg";
  const pre = unwrap(await api.POST("/uploads/presign", { body: { content_type: type, size: blob.size } }));
  const put = await fetch(pre.upload_url!, { method: pre.method ?? "PUT", headers: (pre.headers ?? {}) as Record<string, string>, body: blob });
  if (!put.ok) throw new ApiError(502, "upload_failed", "Không tải được ảnh lên. Bạn thử lại hoặc nhập thông tin thủ công.");
  const done = await api.POST("/uploads/complete", { body: { key: pre.key! } });
  // 503 = máy chủ chưa cấu hình xử lý ảnh (môi trường dev): để /ai/jobs quyết định. Lỗi khác (ảnh hỏng, có mã độc...) thì dừng.
  if (!done.response.ok && done.response.status !== 503) unwrap(done);
  return pre.key!;
}

export async function startJob(imageKeys: string[], opts: { hint?: string; category?: string; condition?: string } = {}): Promise<string> {
  return unwrap(await api.POST("/ai/jobs", { body: { image_keys: imageKeys, ...opts } })).job_id!;
}
export const getJob = async (id: string): Promise<AIJob> => unwrap(await api.GET("/ai/jobs/{id}", { params: { path: { id } } }));
export const regenerate = async (product: AIProduct, priceOptimal: number | undefined, variant: number) =>
  unwrap(await api.POST("/ai/regenerate", { body: { product, price_optimal: priceOptimal, variant } }));

export interface NewListing {
  title: string; description: string; price: number; condition: string; location: string; category: string;
  hashtags: string[]; ai_generated: boolean; job_id?: string; image_keys?: string[];
}
export async function createListing(l: NewListing): Promise<Listing> {
  return unwrap(await api.POST("/listings", { body: { ...l, condition: l.condition as "Tốt", confirmed: true } }));
}

/* ---------- Quyền của chủ thể dữ liệu (C28) ---------- */
export async function exportMyData(): Promise<Record<string, unknown>> {
  return unwrap(await api.GET("/me/export")) as Record<string, unknown>;
}
export async function deleteAccount(password: string): Promise<void> {
  unwrap(await api.DELETE("/me", { body: { password } }));
}

/* ---------- Thiết bị nhận thông báo đẩy (F6) ---------- */
export async function registerDevice(token: string, platform: "android" | "ios"): Promise<void> {
  unwrap(await api.PUT("/me/devices", { body: { token, platform } }));
}
export async function unregisterDevice(token: string): Promise<void> {
  unwrap(await api.DELETE("/me/devices", { body: { token } }));
}
