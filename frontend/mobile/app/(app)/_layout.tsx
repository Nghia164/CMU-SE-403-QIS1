import { Stack } from "expo-router";
import { ShopProvider } from "../../src/shop";
import { font, useTheme } from "../../src/theme";

// Màn hình đẩy lên trên các tab. Tiêu đề thanh trên đặt ở đây để một chỗ đổi được cho cả nhóm.
const TITLES: Record<string, string> = {
  "listing/[id]": "Chi tiết tin",
  "sell/new": "Đăng tin mới",
  checkout: "Thanh toán",
  orders: "Đơn hàng",
  "orders/[id]": "Chi tiết đơn",
  "chat/[id]": "Trò chuyện",
  "seller/[id]": "Người bán",
  favorites: "Yêu thích",
  notifications: "Thông báo",
  "profile-edit": "Sửa hồ sơ",
  privacy: "Dữ liệu và quyền riêng tư",
  report: "Báo cáo",
};

export default function AppLayout() {
  const t = useTheme();
  return (
    <ShopProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.card },
          headerTintColor: t.strong,
          headerTitleStyle: { fontFamily: font.semibold, fontSize: 17 },
          headerBackTitle: "Quay lại",
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {Object.entries(TITLES).map(([name, title]) => (
          <Stack.Screen key={name} name={name} options={{ title }} />
        ))}
      </Stack>
    </ShopProvider>
  );
}
