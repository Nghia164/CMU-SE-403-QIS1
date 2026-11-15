import { useRouter } from "expo-router";
import { Search, SlidersHorizontal } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, FlatList, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { TabScreen } from "../../../src/chrome";
import { listCategories, listListings, type Listing, type SortKey } from "../../../src/data";
import { fmtNum, parseNum } from "../../../src/format";
import { Chip, EmptyState, ErrorState, ListingCard, Loading } from "../../../src/kit";
import { CONDITIONS } from "../../../src/sell";
import { useShop } from "../../../src/shop";
import { MIN_TOUCH, font, radius, space, useTheme } from "../../../src/theme";
import { Button, TextField } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá thấp đến cao" },
  { value: "price_desc", label: "Giá cao đến thấp" },
];

export default function Explore() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { saved, toggleSaved } = useShop();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [cond, setCond] = useState("");
  const [minTxt, setMinTxt] = useState("");
  const [maxTxt, setMaxTxt] = useState("");
  const [price, setPrice] = useState<{ min: number; max: number }>({ min: 0, max: 0 });
  const [open, setOpen] = useState(false);
  const [priceErr, setPriceErr] = useState("");

  const cats = useLoad(listCategories, [], { cacheKey: "masm_categories_v1", focus: false });
  const plain = !q && cat === "all" && sort === "newest" && !cond && !price.min && !price.max;
  const feed = useLoad(
    () => listListings({ q, cat, sort, condition: cond, priceMin: price.min, priceMax: price.max, page: 1 }),
    [q, cat, sort, cond, price.min, price.max],
    { cacheKey: plain ? "masm_feed_v1" : undefined, focus: false },
  );

  // Trang 2 trở đi nối vào cuối; đổi bộ lọc thì bỏ phần đã nối.
  const [more, setMore] = useState<Listing[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => {
    setMore([]);
    setPage(1);
  }, [q, cat, sort, cond, price.min, price.max, feed.data]);

  const items = [...(feed.data?.items ?? []), ...more];
  const total = feed.data?.total ?? 0;
  const loadMore = async () => {
    if (loadingMore || feed.stale || items.length >= total) return;
    setLoadingMore(true);
    try {
      const next = await listListings({ q, cat, sort, condition: cond, priceMin: price.min, priceMax: price.max, page: page + 1 });
      setMore((m) => [...m, ...next.items]);
      setPage(page + 1);
    } catch {
      /* kéo xuống lần nữa sẽ thử lại */
    } finally {
      setLoadingMore(false);
    }
  };

  const applyPrice = () => {
    const min = parseNum(minTxt);
    const max = parseNum(maxTxt);
    if (min && max && min > max) return setPriceErr("Giá thấp nhất không được lớn hơn giá cao nhất.");
    setPriceErr("");
    setPrice({ min, max });
  };
  const filtersOn = sort !== "newest" || !!cond || !!price.min || !!price.max;
  const canSave = user?.role !== "admin";

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: t.card, borderColor: t.borderStrong, borderWidth: 1, borderRadius: radius.md, paddingLeft: space.md }}>
          <Search size={18} color={t.muted} />
          <TextInput
            accessibilityLabel="Tìm kiếm tin đăng"
            placeholder="Tìm đồ cũ, ví dụ máy ảnh"
            placeholderTextColor={t.subtle}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => setQ(text.trim())}
            returnKeyType="search"
            style={{ flex: 1, minHeight: MIN_TOUCH, paddingHorizontal: space.sm, fontFamily: font.regular, fontSize: 16, color: t.strong }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filtersOn ? "Bộ lọc, đang bật" : "Bộ lọc"}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((o) => !o)}
          style={{ width: MIN_TOUCH + 4, minHeight: MIN_TOUCH + 4, borderRadius: radius.md, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: filtersOn || open ? t.primary : t.borderStrong, backgroundColor: filtersOn || open ? t.primarySoft : t.card }}
        >
          <SlidersHorizontal size={20} color={filtersOn || open ? t.primaryText : t.muted} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityLabel="Danh mục">
        {[{ value: "all", label: "Tất cả" }, ...(cats.data ?? [])].map((c) => (
          <Chip key={c.value} label={c.label} selected={cat === c.value} onPress={() => setCat(c.value)} />
        ))}
      </ScrollView>

      {open && (
        <View style={{ gap: space.md, backgroundColor: t.card, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border, padding: space.lg }}>
          <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.body }}>Sắp xếp</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {SORTS.map((s) => <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />)}
          </View>
          <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.body }}>Tình trạng</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Chip label="Mọi tình trạng" selected={!cond} onPress={() => setCond("")} />
            {CONDITIONS.map((c) => <Chip key={c} label={c} selected={cond === c} onPress={() => setCond(c)} />)}
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <TextField label="Giá thấp nhất (₫)" value={fmtNum(parseNum(minTxt))} onChangeText={setMinTxt} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <TextField label="Giá cao nhất (₫)" value={fmtNum(parseNum(maxTxt))} onChangeText={setMaxTxt} keyboardType="number-pad" />
            </View>
          </View>
          {priceErr ? <Text accessibilityRole="alert" style={{ fontFamily: font.regular, fontSize: 13, color: t.dangerText }}>{priceErr}</Text> : null}
          <Button label="Áp dụng giá" variant="secondary" onPress={applyPrice} />
          {filtersOn && (
            <Button
              label="Xóa bộ lọc"
              variant="ghost"
              onPress={() => {
                setSort("newest"); setCond(""); setMinTxt(""); setMaxTxt(""); setPrice({ min: 0, max: 0 }); setPriceErr("");
              }}
            />
          )}
        </View>
      )}
      {feed.stale && !feed.loading ? (
        <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>Đang hiện danh sách đã lưu lần trước. Kéo xuống để tải lại.</Text>
      ) : null}
    </View>
  );

  return (
    <TabScreen title="Khám phá">
      {feed.loading && !feed.data ? (
        <Loading />
      ) : feed.error && !feed.data ? (
        <ErrorState message={feed.error} onRetry={feed.reload} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(l) => l.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          keyboardShouldPersistTaps="handled"
          refreshing={feed.refreshing}
          onRefresh={feed.refresh}
          onEndReachedThreshold={0.4}
          onEndReached={loadMore}
          ListEmptyComponent={
            <EmptyState
              title="Không tìm thấy tin phù hợp"
              body="Bạn thử từ khóa khác hoặc bỏ bớt bộ lọc."
              action={q || filtersOn || cat !== "all" ? { label: "Xóa tìm kiếm và bộ lọc", onPress: () => { setText(""); setQ(""); setCat("all"); setSort("newest"); setCond(""); setPrice({ min: 0, max: 0 }); setMinTxt(""); setMaxTxt(""); } } : undefined}
            />
          }
          ListFooterComponent={loadingMore ? <Loading label="Đang tải thêm" /> : undefined}
          renderItem={({ item }) => (
            <ListingCard
              l={item}
              saved={saved.includes(item.id)}
              onToggleSave={canSave ? () => toggleSaved(item.id).catch((e) => Alert.alert("Chưa lưu được", errorMessage(e))) : undefined}
              onPress={() => router.push(`/listing/${item.id}`)}
            />
          )}
        />
      )}
    </TabScreen>
  );
}
