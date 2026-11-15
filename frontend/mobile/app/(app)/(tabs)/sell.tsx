import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { TabScreen } from "../../../src/chrome";
import { getQuota, listOrders, myListings, setListingHidden } from "../../../src/data";
import { ORDER_STATUS, vnd } from "../../../src/format";
import { Badge, EmptyState, ErrorState, ListingCard, Loading } from "../../../src/kit";
import { MIN_TOUCH, font, radius, space, useTheme } from "../../../src/theme";
import { Button, Segmented } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

/** Trung tâm của người bán: đăng tin mới, tin của tôi (ẩn/hiện), đơn bán cần xử lý. */
export default function SellTab() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [view, setView] = useState<"listings" | "orders">("listings");
  const [busy, setBusy] = useState("");
  const listings = useLoad(myListings, []);
  const orders = useLoad(listOrders, []);
  const quota = useLoad(getQuota, [], { focus: true });

  const mineOrders = (orders.data ?? []).filter((o) => o.seller_id === user?.id);
  const toShip = mineOrders.filter((o) => o.status === "paid").length;
  const cur = view === "listings" ? listings : orders;

  const toggle = async (id: string, hide: boolean) => {
    setBusy(id);
    try {
      await setListingHidden(id, hide);
      await listings.reload();
    } catch (e) {
      Alert.alert("Chưa thực hiện được", errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  const q = quota.data;
  return (
    <TabScreen title="Bán hàng">
      <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>
        <Button label="Đăng tin mới" onPress={() => router.push("/sell/new")} />
        {q ? (
          <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>
            Gợi ý AI hôm nay: còn {q.remaining}/{q.limit} lượt. Hết lượt vẫn đăng tin thủ công được.
          </Text>
        ) : null}
        <Segmented
          label="Hiển thị"
          value={view}
          onChange={setView}
          options={[{ value: "listings", label: "Tin của tôi" }, { value: "orders", label: toShip ? `Đơn bán (${toShip} mới)` : "Đơn bán" }]}
        />
      </View>
      {cur.loading && !cur.data ? (
        <Loading />
      ) : cur.error && !cur.data ? (
        <ErrorState message={cur.error} onRetry={cur.reload} />
      ) : view === "listings" ? (
        <FlatList
          data={listings.data ?? []}
          keyExtractor={(l) => l.id}
          refreshing={listings.refreshing}
          onRefresh={listings.refresh}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          ListEmptyComponent={<EmptyState title="Bạn chưa đăng tin nào" body="Chụp vài tấm ảnh, AI sẽ gợi ý tiêu đề, mô tả và giá để bạn xem lại." action={{ label: "Đăng tin đầu tiên", onPress: () => router.push("/sell/new") }} />}
          renderItem={({ item }) => (
            <View style={{ gap: space.xs }}>
              <ListingCard l={item} onPress={() => router.push(`/listing/${item.id}`)} />
              {(item.status === "active" || item.status === "hidden") && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy === item.id}
                  onPress={() => toggle(item.id, item.status === "active")}
                  style={{ minHeight: MIN_TOUCH, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: space.sm, opacity: busy === item.id ? 0.5 : 1 }}
                >
                  <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.primaryText }}>{item.status === "active" ? "Ẩn tin" : "Hiện lại tin"}</Text>
                </Pressable>
              )}
            </View>
          )}
        />
      ) : (
        <FlatList
          data={mineOrders}
          keyExtractor={(o) => o.id}
          refreshing={orders.refreshing}
          onRefresh={orders.refresh}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          ListEmptyComponent={<EmptyState title="Chưa có đơn bán" body="Khi có người thanh toán tin của bạn, đơn sẽ hiện ở đây." />}
          renderItem={({ item: o }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/orders/${o.id}`)}
              style={{ backgroundColor: t.card, borderColor: o.status === "paid" ? t.primary : t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs, minHeight: 72 }}
            >
              <Text numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 15, color: t.strong }}>{o.listing_title}</Text>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 16, color: t.strong }}>{vnd(o.amount)}</Text>
                <Badge label={o.status === "paid" ? "Cần giao hàng" : (ORDER_STATUS[o.status] ?? o.status)} tone={o.status === "paid" ? "primary" : "neutral"} />
              </View>
            </Pressable>
          )}
        />
      )}
    </TabScreen>
  );
}
