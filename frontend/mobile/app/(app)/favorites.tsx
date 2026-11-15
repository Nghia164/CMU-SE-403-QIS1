import { useRouter } from "expo-router";
import { Alert, FlatList, View } from "react-native";
import { errorMessage } from "../../src/api";
import { listFavorites } from "../../src/data";
import { EmptyState, ErrorState, ListingCard, Loading } from "../../src/kit";
import { OfflineBanner } from "../../src/net";
import { useShop } from "../../src/shop";
import { space, useTheme } from "../../src/theme";
import { useLoad } from "../../src/useLoad";

/** Tin đã bán hoặc bị gỡ vẫn nằm trong danh sách; thẻ tin hiện nhãn trạng thái ("Đã bán", "Đã bị gỡ"...). */
export default function Favorites() {
  const t = useTheme();
  const router = useRouter();
  const { saved, toggleSaved } = useShop();
  const q = useLoad(listFavorites, []);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <OfflineBanner />
      {q.loading && !q.data ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={(q.data ?? []).filter((l) => saved.includes(l.id) || q.loading)}
          keyExtractor={(l) => l.id}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          ListEmptyComponent={<EmptyState title="Chưa có tin yêu thích" body="Chạm biểu tượng trái tim trên tin đăng để lưu lại xem sau." action={{ label: "Đi xem đồ", onPress: () => router.replace("/") }} />}
          renderItem={({ item }) => (
            <ListingCard
              l={item}
              saved={saved.includes(item.id)}
              onToggleSave={() => toggleSaved(item.id).catch((e) => Alert.alert("Chưa lưu được", errorMessage(e)))}
              onPress={() => router.push(`/listing/${item.id}`)}
            />
          )}
        />
      )}
    </View>
  );
}
