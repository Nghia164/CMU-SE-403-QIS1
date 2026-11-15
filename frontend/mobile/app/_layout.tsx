import {
  BeVietnamPro_400Regular, BeVietnamPro_500Medium, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold, useFonts,
} from "@expo-google-fonts/be-vietnam-pro";
import { Slot, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "../src/auth";
import { useTheme } from "../src/theme";

/** Chưa đăng nhập thì vào nhóm (auth); đã đăng nhập mà đang ở (auth) thì vào (app). */
function Guard() {
  const { status } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const t = useTheme();

  useEffect(() => {
    if (status === "loading") return;
    const inAuth = segments[0] === "(auth)";
    if (status === "signedOut" && !inAuth) router.replace("/login");
    if (status === "signedIn" && inAuth) router.replace("/");
  }, [status, segments, router]);

  if (status === "loading") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.bg }}>
        <ActivityIndicator color={t.primary} size="large" accessibilityLabel="Đang tải" />
      </View>
    );
  }
  return <Slot />;
}

export default function RootLayout() {
  const [loaded] = useFonts({ BeVietnamPro_400Regular, BeVietnamPro_500Medium, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="auto" />
        <Guard />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
