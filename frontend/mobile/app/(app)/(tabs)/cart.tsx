import { useRouter } from "expo-router";
import { Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { errorMessage } from "../../../src/api";
import { TabScreen } from "../../../src/chrome";
import { getCart } from "../../../src/data";
import { vnd } from "../../../src/format";
import { Badge, EmptyState, ErrorState, Loading } from "../../../src/kit";
import { useShop } from "../../../src/shop";
import { MIN_TOUCH, font, radius, space, useTheme } from "../../../src/theme";
import { Button } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

export default function CartTab() {
  const t = useTheme();
  const router = useRouter();
  const { removeCart, refreshCart } = useShop();
  const q = useLoad(getCart, []);
  const [busy, setBusy] = useState("");

  const items = q.data?.items ?? [];
  const okItems = items.filter((i) => i.available !== false);

  const remove = async (id: string) => {
    setBusy(id);
    try {
      await removeCart(id);
      await q.reload();
    } catch (e) {
      Alert.alert("Chưa bỏ được", errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <TabScreen title="Giỏ hàng">
      {q.loading && !q.data ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(i) => i.listing?.id ?? Math.random().toString()}
            contentContainerStyle={{ padding: space.lg, gap: space.md }}
            refreshing={q.refreshing}
            onRefresh={async () => { await q.refresh(); await refreshCart(); }}
            ListEmptyComponent={<EmptyState title="Giỏ hàng trống" body="Thêm đồ bạn thích từ Khám phá. Giỏ hàng không giữ hàng, ai thanh toán trước sẽ mua được." action={{ label: "Đi xem đồ", onPress: () => router.replace("/") }} />}
            renderItem={({ item }) => {
              const l = item.listing;
              if (!l) return null;
              const off = item.available === false;
              return (
                <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: radius.lg, opacity: off ? 0.7 : 1 }}>
                  <Pressable accessibilityRole="button" onPress={() => router.push(`/listing/${l.id}`)} style={{ flex: 1, padding: space.md, gap: space.xs, minHeight: 72 }}>
                    <Text numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 15, color: t.strong }}>{l.title}</Text>
                    <Text style={{ fontFamily: font.bold, fontSize: 16, color: t.strong }}>{vnd(l.price)}</Text>
                    {off ? <Badge label={item.reason || "Không còn khả dụng"} tone="danger" /> : null}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Bỏ ${l.title} khỏi giỏ`}
                    disabled={busy === l.id}
                    onPress={() => remove(l.id)}
                    style={{ width: MIN_TOUCH + 8, minHeight: MIN_TOUCH + 8, alignItems: "center", justifyContent: "center" }}
                  >
                    <Trash2 size={20} color={t.muted} />
                  </Pressable>
                </View>
              );
            }}
          />
          {items.length > 0 && (
            <View style={{ padding: space.lg, gap: space.sm, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: font.regular, fontSize: 16, color: t.body }}>Tổng ({okItems.length} tin)</Text>
                <Text style={{ fontFamily: font.bold, fontSize: 18, color: t.strong }}>{vnd(q.data?.total ?? 0)}</Text>
              </View>
              <Button label="Thanh toán" disabled={okItems.length === 0} onPress={() => router.push("/checkout")} />
            </View>
          )}
        </>
      )}
    </TabScreen>
  );
}
