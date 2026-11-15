import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View, FlatList } from "react-native";
import { useAuth } from "../../../src/auth";
import { publicProfile } from "../../../src/data";
import { dateOnly } from "../../../src/format";
import { EmptyState, ErrorState, ListingCard, Loading, Stars } from "../../../src/kit";
import { OfflineBanner } from "../../../src/net";
import { font, radius, space, useTheme } from "../../../src/theme";
import { Button } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

/** Trang công khai của người bán: giới thiệu, điểm đánh giá, tin đang bán và nhận xét. */
export default function SellerPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const q = useLoad(() => publicProfile(id), [id]);

  if (q.loading && !q.data) return <Loading />;
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={q.reload} />;
  const p = q.data;
  if (!p) return <EmptyState title="Không tìm thấy người bán" action={{ label: "Quay lại", onPress: () => router.back() }} />;
  const listings = p.listings ?? [];
  const reviews = p.reviews ?? [];

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <OfflineBanner />
      <View style={{ gap: space.xs }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: t.strong }}>{p.name}</Text>
        {p.joined_at ? <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.muted }}>Tham gia {dateOnly(p.joined_at)}</Text> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Stars value={Math.round(p.rating?.average ?? 0)} />
          <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.body }}>
            {p.rating?.count ? `${(p.rating.average ?? 0).toFixed(1)} (${p.rating.count} đánh giá)` : "Chưa có đánh giá"}
          </Text>
        </View>
        {p.bio ? <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: t.body }}>{p.bio}</Text> : null}
      </View>
      {user && user.id !== id && user.role !== "admin" && (
        <Button label="Báo cáo người dùng này" variant="ghost" onPress={() => router.push({ pathname: "/report", params: { type: "user", id, title: p.name ?? "" } })} />
      )}
      <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 18, color: t.strong }}>Đang bán ({listings.length})</Text>
    </View>
  );

  const footer = reviews.length ? (
    <View style={{ gap: space.md, marginTop: space.xl }}>
      <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 18, color: t.strong }}>Đánh giá ({reviews.length})</Text>
      {reviews.map((r) => (
        <View key={r.id} style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs }}>
          <Stars value={r.rating ?? 0} size={16} />
          {r.comment ? <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.body }}>{r.comment}</Text> : null}
          <Text style={{ fontFamily: font.regular, fontSize: 12, color: t.muted }}>{r.buyer_name} · {dateOnly(r.created_at)}</Text>
        </View>
      ))}
    </View>
  ) : undefined;

  return (
    <FlatList
      style={{ backgroundColor: t.bg }}
      data={listings}
      keyExtractor={(l) => l.id}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl }}
      ListHeaderComponent={header}
      ListEmptyComponent={<Text style={{ fontFamily: font.regular, fontSize: 15, color: t.muted }}>Hiện chưa có tin đang bán.</Text>}
      ListFooterComponent={footer}
      renderItem={({ item }) => <ListingCard l={item} onPress={() => router.push(`/listing/${item.id}`)} />}
    />
  );
}
