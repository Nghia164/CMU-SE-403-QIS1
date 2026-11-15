import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useAuth } from "../../../src/auth";
import { listOrders } from "../../../src/data";
import { ORDER_STATUS, dateOnly, vnd } from "../../../src/format";
import { Badge, EmptyState, ErrorState, Loading } from "../../../src/kit";
import { OfflineBanner } from "../../../src/net";
import { font, radius, space, useTheme } from "../../../src/theme";
import { Segmented } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

/** Đơn mua và đơn bán của tôi. Người bán mở thẳng tab "Đơn bán" từ màn Bán hàng (?as=sell). */
export default function Orders() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ as?: string }>();
  const [view, setView] = useState<"buy" | "sell">(params.as === "sell" || (!params.as && user?.role === "seller") ? "sell" : "buy");
  const q = useLoad(listOrders, []);
  const rows = (q.data ?? []).filter((o) => (view === "sell" ? o.seller_id === user?.id : o.buyer_id === user?.id));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <OfflineBanner />
      <View style={{ padding: space.lg }}>
        <Segmented label="Hiển thị" value={view} onChange={setView} options={[{ value: "buy", label: "Đơn mua" }, { value: "sell", label: "Đơn bán" }]} />
      </View>
      {q.loading && !q.data ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(o) => o.id}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.md }}
          ListEmptyComponent={<EmptyState title={view === "sell" ? "Chưa có đơn bán" : "Chưa có đơn mua"} body={view === "sell" ? "Khi có người mua tin của bạn, đơn sẽ hiện ở đây." : "Đơn bạn đã thanh toán sẽ hiện ở đây."} />}
          renderItem={({ item: o }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/orders/${o.id}`)}
              style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs, minHeight: 72 }}
            >
              <Text numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 15, color: t.strong }}>{o.listing_title}</Text>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 16, color: t.strong }}>{vnd(o.amount)}</Text>
                <Badge label={ORDER_STATUS[o.status] ?? o.status} tone={o.status === "delivered" ? "primary" : "neutral"} />
              </View>
              <Text style={{ fontFamily: font.regular, fontSize: 12, color: t.muted }}>{dateOnly(o.created_at)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
