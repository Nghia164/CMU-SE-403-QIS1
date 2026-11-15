import NetInfo from "@react-native-community/netinfo";
import { WifiOff } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { font, radius, space, useTheme } from "./theme";

/** true khi có mạng (chưa biết thì coi là có, để không chặn nhầm). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false && s.isInternetReachable !== false)), []);
  return online;
}

/** Dải thông báo mất mạng: dữ liệu đang xem là bản cũ, thao tác ghi sẽ thất bại. */
export function OfflineBanner() {
  const online = useOnline();
  const t = useTheme();
  if (online) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: t.infoBg, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.md, marginHorizontal: space.lg, marginTop: space.sm }}
    >
      <WifiOff size={18} color={t.infoText} />
      <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: t.infoText }}>
        Bạn đang ngoại tuyến. Dữ liệu hiển thị có thể đã cũ; bản nháp tin vẫn được lưu trên máy.
      </Text>
    </View>
  );
}
