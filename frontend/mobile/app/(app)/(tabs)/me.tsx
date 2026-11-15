import { useRouter } from "expo-router";
import { Bell, BellRing, Heart, Package, Pencil, ShieldCheck, Store } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, ScrollView, Switch, Text, View } from "react-native";
import { errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { TabScreen } from "../../../src/chrome";
import { Badge, Group, LinkRow } from "../../../src/kit";
import { disablePush, enablePush, pushPermission, pushWanted, type PushPermission } from "../../../src/push";
import { useShop } from "../../../src/shop";
import { MIN_TOUCH, font, space, useTheme } from "../../../src/theme";
import { Button, Notice } from "../../../src/ui";

const ROLE: Record<string, string> = { buyer: "Người mua", seller: "Người bán", admin: "Quản trị viên" };

export default function Me() {
  const t = useTheme();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { unread } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [perm, setPerm] = useState<PushPermission>("undetermined");
  const [pushOn, setPushOn] = useState(false);
  const [pushNote, setPushNote] = useState("");

  useEffect(() => {
    pushPermission().then(setPerm).catch(() => {});
    pushWanted().then(setPushOn).catch(() => {});
  }, []);

  const togglePush = async (on: boolean) => {
    setPushNote("");
    if (!on) {
      const err = await disablePush();
      if (err) setPushNote(err);
      else setPushOn(false);
      return;
    }
    const msg = await enablePush();
    setPerm(await pushPermission());
    setPushOn(!msg);
    if (msg) setPushNote(msg);
  };

  const logout = async () => {
    setBusy(true);
    try {
      await signOut();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const isSeller = user?.role === "seller";
  return (
    <TabScreen title="Tôi">
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl, gap: space.xl }}>
        <View style={{ paddingHorizontal: space.lg, gap: space.xs }}>
          <Text style={{ fontFamily: font.bold, fontSize: 20, color: t.strong }}>{user?.name}</Text>
          <Text style={{ fontFamily: font.regular, fontSize: 15, color: t.muted }}>{user?.email}</Text>
          <Badge label={ROLE[user?.role ?? ""] ?? user?.role ?? ""} tone="primary" />
        </View>

        <Group title="Hoạt động">
          <LinkRow icon={Bell} label="Thông báo" badge={unread} onPress={() => router.push("/notifications")} />
          {user?.role !== "admin" && <LinkRow icon={Package} label={isSeller ? "Đơn bán và đơn mua" : "Đơn của tôi"} onPress={() => router.push(isSeller ? { pathname: "/orders", params: { as: "sell" } } : "/orders")} />}
          {user?.role !== "admin" && <LinkRow icon={Heart} label="Yêu thích" onPress={() => router.push("/favorites")} />}
          {isSeller && <LinkRow icon={Store} label="Trang người bán của tôi" onPress={() => router.push(`/seller/${user!.id}`)} />}
        </Group>

        <Group title="Tài khoản">
          <LinkRow icon={Pencil} label="Sửa hồ sơ" onPress={() => router.push("/profile-edit")} />
          <LinkRow icon={ShieldCheck} label="Dữ liệu và quyền riêng tư" onPress={() => router.push("/privacy")} />
          <View style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, backgroundColor: t.card }}>
            <BellRing size={20} color={t.muted} />
            <View style={{ flex: 1, paddingVertical: space.sm }}>
              <Text style={{ fontFamily: font.medium, fontSize: 16, color: t.strong }}>Thông báo đẩy</Text>
              <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>
                {perm === "unsupported" ? "Chỉ có trên thiết bị thật" : pushOn ? "Đang bật trên thiết bị này" : "Nhận đơn hàng và tin nhắn ngay cả khi không mở app"}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Thông báo đẩy"
              value={pushOn}
              disabled={perm === "unsupported"}
              onValueChange={togglePush}
              trackColor={{ true: t.primary, false: t.borderStrong }}
              style={{ minHeight: MIN_TOUCH }}
            />
          </View>
        </Group>
        {pushNote ? (
          <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
            <Notice>{pushNote}</Notice>
            {perm === "denied" ? <Button label="Mở Cài đặt" variant="secondary" onPress={() => Linking.openSettings()} /> : null}
          </View>
        ) : null}

        <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
          {error ? <Notice kind="error">{error}</Notice> : null}
          <Button label="Đăng xuất" variant="secondary" onPress={logout} loading={busy} />
        </View>
      </ScrollView>
    </TabScreen>
  );
}
