import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OfflineBanner } from "./net";
import { font, space, useTheme } from "./theme";
import { Screen } from "./ui";

/** Khung của màn hình trong tab: tiêu đề, dải ngoại tuyến, vùng an toàn phía trên. */
export function TabScreen({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Screen>
      <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, paddingBottom: space.sm, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: t.strong, flexShrink: 1 }}>{title}</Text>
        {right}
      </View>
      <OfflineBanner />
      {children}
    </Screen>
  );
}
