import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { errorMessage } from "../../src/api";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../../src/data";
import { timeAgo } from "../../src/format";
import { EmptyState, ErrorState, Loading } from "../../src/kit";
import { OfflineBanner } from "../../src/net";
import { linkToRoute } from "../../src/sell";
import { useShop } from "../../src/shop";
import { font, radius, space, useTheme } from "../../src/theme";
import { Button } from "../../src/ui";
import { useLoad } from "../../src/useLoad";
import { Alert } from "react-native";

export default function Notifications() {
  const t = useTheme();
  const router = useRouter();
  const { refreshUnread } = useShop();
  const q = useLoad(listNotifications, []);
  const items = q.data?.items ?? [];

  const open = async (id: string, link: string, read: boolean) => {
    if (!read) {
      try {
        await markNotificationRead(id);
        q.setData((d) => (d ? { ...d, items: d.items.map((n) => (n.id === id ? { ...n, read: true } : n)) } : d));
        void refreshUnread();
      } catch {
        /* vẫn cho mở: đánh dấu đã đọc là tiện ích */
      }
    }
    const route = linkToRoute(link);
    if (route) router.push(route as never);
  };

  const readAll = async () => {
    try {
      await markAllNotificationsRead();
      await q.reload();
      void refreshUnread();
    } catch (e) {
      Alert.alert("Chưa thực hiện được", errorMessage(e));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <OfflineBanner />
      {q.loading && !q.data ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n.id ?? ""}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          ListHeaderComponent={(q.data?.unread ?? 0) > 0 ? <Button label="Đánh dấu tất cả đã đọc" variant="secondary" onPress={readAll} /> : undefined}
          ListEmptyComponent={<EmptyState title="Chưa có thông báo" body="Khi có đơn hàng, tin nhắn hoặc gợi ý AI mới, bạn sẽ thấy ở đây." />}
          renderItem={({ item: n }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${n.read ? "" : "Chưa đọc. "}${n.title}. ${n.body}`}
              onPress={() => open(n.id ?? "", n.link ?? "", !!n.read)}
              style={{ backgroundColor: n.read ? t.card : t.primarySoft, borderColor: n.read ? t.border : t.primary, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs, minHeight: 64 }}
            >
              <Text style={{ fontFamily: n.read ? font.medium : font.semibold, fontSize: 15, color: t.strong }}>{n.title}</Text>
              {n.body ? <Text numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 14, color: t.body }}>{n.body}</Text> : null}
              <Text style={{ fontFamily: font.regular, fontSize: 12, color: t.muted }}>{timeAgo(n.created_at)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
