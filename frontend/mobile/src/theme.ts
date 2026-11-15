/**
 * Token MASM Design System (frontend/design-system/tokens/colors.css) cho React Native.
 * Màu amber chỉ dành cho gợi ý AI; primary là teal; nền sand.
 */
import { useColorScheme } from "react-native";

export const light = {
  bg: "#F7F5F0", card: "#FFFFFF", sunken: "#EFECE5",
  strong: "#1F1D19", body: "#2F2C27", muted: "#5E584D", subtle: "#7A7366",
  border: "#E2DDD3", borderStrong: "#CCC5B8", focus: "#157260",
  primary: "#157260", primaryPressed: "#125C4E", onPrimary: "#FFFFFF", primarySoft: "#EEF8F5", primaryText: "#125C4E",
  aiBg: "#FFF7E6", aiBorder: "#F5BB4D", aiText: "#6E400D",
  dangerBg: "#FCEDEC", dangerText: "#9C2A22", danger: "#C0362C",
  infoBg: "#EDF3FA", infoText: "#1D4F87",
};
export type Theme = typeof light;

export const dark: Theme = {
  bg: "#141310", card: "#1F1D19", sunken: "#191814",
  strong: "#F6F3EC", body: "#E7E2D8", muted: "#BDB6A9", subtle: "#958D80",
  border: "#34302A", borderStrong: "#4A453C", focus: "#72C3AF",
  primary: "#72C3AF", primaryPressed: "#A7DCCD", onPrimary: "#07231E", primarySoft: "#12302A", primaryText: "#A7DCCD",
  aiBg: "#2E220E", aiBorder: "#7A5414", aiText: "#FAD58A",
  dangerBg: "#361917", dangerText: "#F5A49C", danger: "#EE7A70",
  infoBg: "#152539", infoText: "#A9CBF0",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16 } as const;
/** Vùng chạm tối thiểu (DESIGN-SYSTEM: 44px). */
export const MIN_TOUCH = 44;

export const font = {
  regular: "BeVietnamPro_400Regular",
  medium: "BeVietnamPro_500Medium",
  semibold: "BeVietnamPro_600SemiBold",
  bold: "BeVietnamPro_700Bold",
} as const;

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light;
}
