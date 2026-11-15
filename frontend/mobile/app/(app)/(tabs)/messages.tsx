import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { TabScreen } from "../../../src/chrome";
import { listConversations } from "../../../src/data";
import { timeAgo } from "../../../src/format";
import { EmptyState, ErrorState, Loading } from "../../../src/kit";
import { font, radius, space, useTheme } from "../../../src/theme";
import { useLoad } from "../../../src/useLoad";

export default function Messages() {
  const t = useTheme();
  const router = useRouter();
  const q = useLoad(listConversations, []);
  return (
    <TabScreen title="Tin nhắn">
      {q.loading && !q.data ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={q.data ?? []}
          keyExtractor={(c) => c.id ?? ""}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          ListEmptyComponent={<EmptyState title="Chưa có cuộc trò chuyện" body="Mở một tin đăng và chọn “Nhắn người bán” để hỏi thêm về món đồ." />}
          renderItem={({ item: c }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${c.listing_title}. ${c.last_message ?? ""}${c.unread ? `. ${c.unread} tin chưa đọc` : ""}`}
              onPress={() => router.push(`/chat/${c.id}`)}
              style={{ backgroundColor: t.card, borderColor: c.unread ? t.primary : t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs, minHeight: 72 }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: c.unread ? font.semibold : font.medium, fontSize: 15, color: t.strong }}>{c.listing_title}</Text>
                <Text style={{ fontFamily: font.regular, fontSize: 12, color: t.muted }}>{timeAgo(c.updated_at)}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.regular, fontSize: 14, color: t.muted }}>{c.last_message || "Chưa có tin nhắn"}</Text>
                {c.unread ? (
                  <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: t.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>
                    <Text style={{ fontFamily: font.semibold, fontSize: 12, color: t.onPrimary }}>{c.unread}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </TabScreen>
  );
}
