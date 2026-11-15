import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { ApiError, errorMessage, newIdempotencyKey } from "../../src/api";
import { useAuth } from "../../src/auth";
import { checkout, getCart, type Order } from "../../src/data";
import { isPhone, vnd } from "../../src/format";
import { ErrorState, Loading } from "../../src/kit";
import { OfflineBanner } from "../../src/net";
import { useShop } from "../../src/shop";
import { font, space, useTheme } from "../../src/theme";
import { Body, Button, H1, Notice, TextField } from "../../src/ui";
import { useLoad } from "../../src/useLoad";

/** Thanh toán giả lập: không có tiền thật, backend tạo đơn ở trạng thái "đã thanh toán". */
export default function Checkout() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { refreshCart } = useShop();
  const cart = useLoad(getCart, [], { focus: false });
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState(user?.address ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ orders: Order[]; skipped: string[] } | null>(null);
  // Cùng một lần thanh toán dùng cùng khóa: bấm lại khi mạng chập chờn không tạo đơn thứ hai.
  const key = useRef(newIdempotencyKey());

  const items = (cart.data?.items ?? []).filter((i) => i.available !== false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = "Nhập tên người nhận";
    if (!isPhone(phone)) e.phone = "Số điện thoại chưa đúng, ví dụ 0912345678";
    if (address.trim().length < 5) e.address = "Nhập địa chỉ nhận hàng đầy đủ";
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await checkout({ receiver_name: name.trim(), phone: phone.replace(/\s/g, ""), address: address.trim() }, key.current);
      key.current = newIdempotencyKey();
      await refreshCart();
      setDone({ orders: r.orders ?? [], skipped: (r.skipped ?? []).map((s) => s.title ?? "Một tin") });
    } catch (err) {
      // 409: giỏ đã đổi (tin bị bán hoặc gỡ); tải lại giỏ để người dùng thấy.
      if (err instanceof ApiError && err.status === 409) void cart.reload();
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <H1>{done.orders.length ? "Thanh toán thành công" : "Chưa có đơn nào"}</H1>
        {done.orders.map((o) => (
          <Body key={o.id}>{o.listing_title} · {vnd(o.amount)}</Body>
        ))}
        {done.skipped.length ? <Notice>Không thanh toán được vì đã bán hoặc bị gỡ: {done.skipped.join(", ")}.</Notice> : null}
        <Notice>Đây là thanh toán giả lập, không trừ tiền thật.</Notice>
        <Button label="Xem đơn hàng" onPress={() => router.replace("/orders")} />
        <Button label="Tiếp tục xem đồ" variant="secondary" onPress={() => router.replace("/")} />
      </ScrollView>
    );
  }
  if (cart.loading && !cart.data) return <Loading />;
  if (cart.error && !cart.data) return <ErrorState message={cart.error} onRetry={cart.reload} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <OfflineBanner />
        <View style={{ gap: space.xs }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>Đơn hàng ({items.length} tin)</Text>
          {items.map((i) => (
            <View key={i.listing?.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.regular, fontSize: 15, color: t.body }}>{i.listing?.title}</Text>
              <Text style={{ fontFamily: font.medium, fontSize: 15, color: t.strong }}>{vnd(i.listing?.price ?? 0)}</Text>
            </View>
          ))}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: space.sm }}>
            <Text style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>Tổng cộng</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 18, color: t.strong }}>{vnd(cart.data?.total ?? 0)}</Text>
          </View>
        </View>
        <Notice>Thanh toán giả lập: không có tiền thật được trừ.</Notice>
        <TextField label="Tên người nhận" value={name} onChangeText={setName} error={errors.name} autoComplete="name" textContentType="name" />
        <TextField label="Số điện thoại" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
        <TextField label="Địa chỉ nhận hàng" value={address} onChangeText={setAddress} error={errors.address} multiline autoComplete="street-address" textContentType="fullStreetAddress" />
        {formError ? <Notice kind="error">{formError}</Notice> : null}
        <Button label={`Thanh toán ${vnd(cart.data?.total ?? 0)}`} onPress={submit} loading={busy} disabled={items.length === 0} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
