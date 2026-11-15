import { useLocalSearchParams, useRouter } from "expo-router";
import { ShieldCheck, Star } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { getListing, openConversation, publicProfile, setListingHidden } from "../../../src/data";
import { LISTING_STATUS, timeAgo, vnd } from "../../../src/format";
import { Badge, EmptyState, ErrorState, Loading, listingTone } from "../../../src/kit";
import { OfflineBanner } from "../../../src/net";
import { useShop } from "../../../src/shop";
import { MIN_TOUCH, font, radius, space, useTheme } from "../../../src/theme";
import { Button, Notice } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

/** Dải ảnh vuốt ngang; không có ảnh thì không hiện gì (tin cũ chưa có ảnh). */
function Photos({ urls, title }: { urls: string[]; title: string }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  const w = width - space.lg * 2;
  if (!urls.length) return null;
  return (
    <View style={{ gap: space.xs }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}
        style={{ width: w, borderRadius: radius.lg, backgroundColor: t.sunken }}
      >
        {urls.map((u, n) => (
          <Image
            key={u}
            source={{ uri: u }}
            accessibilityLabel={`${title}, ảnh ${n + 1}/${urls.length}`}
            accessibilityIgnoresInvertColors
            style={{ width: w, height: Math.round((w * 3) / 4) }}
            resizeMode="contain"
          />
        ))}
      </ScrollView>
      {urls.length > 1 ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.regular, fontSize: 12, color: t.muted, textAlign: "center" }}>
          {i + 1}/{urls.length}
        </Text>
      ) : null}
    </View>
  );
}

export default function ListingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { saved, toggleSaved, cartIds, addCart } = useShop();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const q = useLoad(async () => {
    const l = await getListing(id);
    if (!l) return { l: null, seller: null };
    const seller = await publicProfile(l.seller_id).catch(() => null); // thiếu thông tin người bán không chặn xem tin
    return { l, seller };
  }, [id]);

  if (q.loading && !q.data) return <Loading />;
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={q.reload} />;
  const l = q.data?.l;
  if (!l) return <EmptyState title="Không tìm thấy tin" body="Tin có thể đã bị gỡ hoặc không còn tồn tại." action={{ label: "Về Khám phá", onPress: () => router.replace("/") }} />;
  const seller = q.data?.seller;

  const mine = user?.id === l.seller_id;
  const isBuyer = user?.role === "buyer";
  const sold = l.status === "sold";
  const available = l.status === "active";
  const inCart = cartIds.includes(l.id);
  const isSaved = saved.includes(l.id);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError("");
    setNote("");
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}>
      <OfflineBanner />
      <Photos urls={(l.images ?? []).map((i) => i.url ?? "").filter(Boolean)} title={l.title} />
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
          <Badge label={l.condition} />
          {l.status !== "active" ? <Badge label={LISTING_STATUS[l.status] ?? l.status} tone={listingTone(l.status)} /> : null}
        </View>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 31, color: t.strong }}>{l.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
          <Text style={{ fontFamily: font.bold, fontSize: 26, color: t.strong }}>{vnd(l.price)}</Text>
          {l.original_price && l.original_price > l.price ? (
            <Text style={{ fontFamily: font.regular, fontSize: 15, color: t.muted, textDecorationLine: "line-through" }}>{vnd(l.original_price)}</Text>
          ) : null}
        </View>
        <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.muted }}>
          {[l.location, timeAgo(l.created_at)].filter(Boolean).join(" · ")}
        </Text>
      </View>

      {sold ? <Notice>Tin này đã bán.</Notice> : !available ? <Notice>Tin này hiện không còn khả dụng.</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}
      {note ? <Notice>{note}</Notice> : null}

      {isBuyer && !mine && (
        <View style={{ gap: space.sm }}>
          <Button
            label="Mua ngay"
            disabled={!available}
            loading={busy === "buy"}
            onPress={() => run("buy", async () => {
              if (!inCart) await addCart(l.id);
              router.push("/checkout");
            })}
          />
          <Button
            label={inCart ? "Đã có trong giỏ" : "Thêm vào giỏ"}
            variant="secondary"
            disabled={!available || inCart}
            loading={busy === "cart"}
            onPress={() => run("cart", async () => {
              await addCart(l.id);
              setNote("Đã thêm vào giỏ hàng.");
            })}
          />
        </View>
      )}
      {mine && (l.status === "active" || l.status === "hidden") && (
        <Button
          label={l.status === "active" ? "Ẩn tin này" : "Hiện lại tin"}
          variant="secondary"
          loading={busy === "hide"}
          onPress={() => run("hide", async () => {
            await setListingHidden(l.id, l.status === "active");
            await q.reload();
          })}
        />
      )}

      {l.description ? (
        <View style={{ gap: space.xs }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>Mô tả</Text>
          <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: t.body }}>{l.description}</Text>
        </View>
      ) : null}
      {l.hashtags?.length ? (
        <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 22, color: t.primaryText }}>{l.hashtags.join("  ")}</Text>
      ) : null}
      {l.ai_generated ? (
        <View style={{ flexDirection: "row", gap: space.xs, alignItems: "center" }}>
          <ShieldCheck size={16} color={t.muted} />
          <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>Người bán đã xem lại nội dung do AI gợi ý.</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Người bán ${l.seller_name ?? ""}`}
        onPress={() => router.push(`/seller/${l.seller_id}`)}
        style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs, minHeight: MIN_TOUCH }}
      >
        <Text style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>{l.seller_name ?? seller?.name ?? "Người bán"}</Text>
        {seller?.rating?.count ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <Star size={16} color={t.aiBorder} fill={t.aiBorder} />
            <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.body }}>
              {(seller.rating.average ?? 0).toFixed(1)} ({seller.rating.count} đánh giá)
            </Text>
          </View>
        ) : (
          <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.muted }}>Chưa có đánh giá</Text>
        )}
      </Pressable>

      {user && !mine && user.role !== "admin" && (
        <View style={{ gap: space.sm }}>
          <Button
            label="Nhắn người bán"
            variant="secondary"
            loading={busy === "chat"}
            onPress={() => run("chat", async () => {
              const c = await openConversation(l.id);
              router.push(`/chat/${c.id}`);
            })}
          />
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                label={isSaved ? "Bỏ yêu thích" : "Yêu thích"}
                variant="ghost"
                onPress={() => toggleSaved(l.id).catch((e) => Alert.alert("Chưa lưu được", errorMessage(e)))}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Báo cáo tin" variant="ghost" onPress={() => router.push({ pathname: "/report", params: { type: "listing", id: l.id, title: l.title } })} />
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}
