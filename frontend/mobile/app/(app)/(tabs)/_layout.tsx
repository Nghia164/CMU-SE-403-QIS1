import { Compass, MessageCircle, ShoppingCart, Store, User } from "lucide-react-native";
import { Tabs } from "expo-router";
import { useAuth } from "../../../src/auth";
import { useShop } from "../../../src/shop";
import { font, useTheme } from "../../../src/theme";

/** Tab theo vai trò: người mua có Giỏ hàng, người bán có Bán hàng; quản trị viên dùng web nên chỉ xem được Khám phá và Tôi. */
export default function TabsLayout() {
  const t = useTheme();
  const { user } = useAuth();
  const { cartIds } = useShop();
  const role = user?.role;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.primaryText,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border },
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Khám phá", tabBarIcon: ({ color, size }) => <Compass color={color} size={size} /> }} />
      <Tabs.Screen
        name="cart"
        options={{
          title: "Giỏ hàng",
          href: role === "buyer" ? undefined : null,
          tabBarBadge: cartIds.length || undefined,
          tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="sell"
        options={{ title: "Bán hàng", href: role === "seller" ? undefined : null, tabBarIcon: ({ color, size }) => <Store color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="messages"
        options={{ title: "Tin nhắn", href: role === "admin" ? null : undefined, tabBarIcon: ({ color, size }) => <MessageCircle color={color} size={size} /> }}
      />
      <Tabs.Screen name="me" options={{ title: "Tôi", tabBarIcon: ({ color, size }) => <User color={color} size={size} /> }} />
    </Tabs>
  );
}
