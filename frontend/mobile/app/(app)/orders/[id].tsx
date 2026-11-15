import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { confirmReceived, createReview, getOrder, orderReview, shipOrder } from "../../../src/data";
import { ORDER_STATUS, dateTime, vnd } from "../../../src/format";
import { Badge, ErrorState, Field, Loading, Stars } from "../../../src/kit";
import { OfflineBanner } from "../../../src/net";
import { font, space, useTheme } from "../../../src/theme";
import { Button, Notice, TextField } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

const STEPS: { key: string; label: string }[] = [
  { key: "paid", label: "Đã thanh toán" },
  { key: "shipping", label: "Đang giao" },
  { key: "delivered", label: "Đã nhận hàng" },
];

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const q = useLoad(async () => {
    const o = await getOrder(id);
    const review = o.status === "delivered" ? await orderReview(id).catch(() => null) : null;
    return { o, review };
  }, [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  if (q.loading && !q.data) return <Loading />;
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={q.reload} />;
  const o = q.data!.o;
  const review = q.data!.review;
  const isBuyer = user?.id === o.buyer_id;
  const isSeller = user?.id === o.seller_id;

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      await q.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const reached = STEPS.findIndex((s) => s.key === o.status);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}>
        <OfflineBanner />
        <View style={{ gap: space.xs }}>
          <Text style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 29, color: t.strong }}>{o.listing_title}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 20, color: t.strong }}>{vnd(o.amount)}</Text>
          <Badge label={ORDER_STATUS[o.status] ?? o.status} tone={o.status === "delivered" ? "primary" : "neutral"} />
        </View>

        <View style={{ gap: space.sm }} accessibilityLabel="Tiến trình đơn hàng">
          {STEPS.map((s, i) => (
            <View key={s.key} style={{ flexDirection: "row", gap: space.md, alignItems: "center", minHeight: 28 }}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i <= reached ? t.primary : t.border }} />
              <Text style={{ flex: 1, fontFamily: i <= reached ? font.medium : font.regular, fontSize: 15, color: i <= reached ? t.strong : t.muted }}>{s.label}</Text>
              <Text style={{ fontFamily: font.regular, fontSize: 12, color: t.muted }}>{dateTime(o.events?.[s.key])}</Text>
            </View>
          ))}
        </View>

        <View style={{ gap: space.md }}>
          <Field label="Người nhận" value={o.receiver_name} />
          <Field label="Số điện thoại" value={o.phone} />
          <Field label="Địa chỉ" value={o.address} />
          <Field label="Mã thanh toán giả lập" value={o.payment_ref} />
        </View>

        {error ? <Notice kind="error">{error}</Notice> : null}

        {isSeller && o.status === "paid" && <Button label="Đã giao cho đơn vị vận chuyển" loading={busy} onPress={() => act(() => shipOrder(o.id))} />}
        {isBuyer && o.status === "shipping" && <Button label="Tôi đã nhận hàng" loading={busy} onPress={() => act(() => confirmReceived(o.id))} />}
        {isSeller && o.status === "shipping" && <Notice>Đang chờ người mua xác nhận đã nhận hàng.</Notice>}

        {o.status === "delivered" && review && (
          <View style={{ gap: space.xs }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>Đánh giá</Text>
            <Stars value={review.rating ?? 0} />
            {review.comment ? <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.body }}>{review.comment}</Text> : null}
          </View>
        )}
        {isBuyer && o.status === "delivered" && !review && (
          <View style={{ gap: space.md }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>Đánh giá người bán</Text>
            <Stars value={rating} onChange={setRating} size={28} />
            <TextField label="Nhận xét (không bắt buộc)" value={comment} onChangeText={setComment} multiline maxLength={500} hint="Tối đa 500 ký tự" />
            <Button label="Gửi đánh giá" disabled={rating < 1} loading={busy} onPress={() => act(() => createReview(o.id, rating, comment))} />
          </View>
        )}

        <Button label="Xem tin" variant="secondary" onPress={() => router.push(`/listing/${o.listing_id}`)} />
        {isBuyer && <Button label="Trang người bán" variant="ghost" onPress={() => router.push(`/seller/${o.seller_id}`)} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
