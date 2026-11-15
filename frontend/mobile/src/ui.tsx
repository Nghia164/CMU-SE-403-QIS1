/** Thành phần giao diện dùng chung, theo MASM Design System: vùng chạm tối thiểu 44px, focus luôn hiện, tiếng Việt có dấu. */
import { Eye, EyeOff } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import { MIN_TOUCH, font, radius, space, useTheme } from "./theme";

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ flex: 1, backgroundColor: t.bg }, style]}>{children}</View>;
}

export function H1({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 28, lineHeight: 34, color: t.strong }}>
      {children}
    </Text>
  );
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <Text style={[{ fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: muted ? t.muted : t.body }, style as object]}>{children}</Text>;
}

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  label, onPress, variant = "primary", loading, disabled,
}: { label: string; onPress: () => void; variant?: Variant; loading?: boolean; disabled?: boolean }) {
  const t = useTheme();
  const off = disabled || loading;
  const bg = variant === "primary" ? t.primary : variant === "danger" ? t.danger : "transparent";
  const fg = variant === "primary" ? t.onPrimary : variant === "danger" ? "#FFFFFF" : t.primaryText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed && variant === "primary" ? t.primaryPressed : bg,
          borderColor: variant === "secondary" ? t.borderStrong : "transparent",
          borderWidth: variant === "secondary" ? 1 : 0,
          opacity: off ? 0.5 : 1,
        },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ fontFamily: font.semibold, fontSize: 16, color: fg }}>{label}</Text>}
    </Pressable>
  );
}

export function TextField({
  label, error, hint, secure, ...rest
}: { label: string; error?: string; hint?: string; secure?: boolean } & Omit<TextInputProps, "secureTextEntry">) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: space.xs }}>
      <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.body }}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: t.card, borderColor: error ? t.danger : focused ? t.focus : t.borderStrong, borderWidth: focused ? 2 : 1 },
        ]}
      >
        <TextInput
          {...rest}
          accessibilityLabel={label}
          secureTextEntry={secure && !shown}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          placeholderTextColor={t.subtle}
          style={{ flex: 1, minHeight: MIN_TOUCH, fontFamily: font.regular, fontSize: 16, color: t.strong, paddingHorizontal: space.md }}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            onPress={() => setShown((s) => !s)}
            style={styles.eye}
          >
            {shown ? <EyeOff size={20} color={t.muted} /> : <Eye size={20} color={t.muted} />}
          </Pressable>
        )}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={{ fontFamily: font.regular, fontSize: 13, color: t.dangerText }}>{error}</Text>
      ) : hint ? (
        <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function Checkbox({ checked, onChange, children, error }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; error?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md, minHeight: MIN_TOUCH, paddingVertical: space.xs }}
      >
        <View
          style={[styles.box, { borderColor: checked ? t.primary : t.borderStrong, backgroundColor: checked ? t.primary : t.card }]}
        >
          {checked && <Text style={{ color: t.onPrimary, fontFamily: font.bold, fontSize: 14 }}>✓</Text>}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: font.regular, fontSize: 13, color: t.dangerText }}>{error}</Text> : null}
    </View>
  );
}

export function Segmented<T extends string>({
  label, options, value, onChange,
}: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.body }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(o.value)}
              style={[styles.seg, { backgroundColor: on ? t.primarySoft : t.card, borderColor: on ? t.primary : t.borderStrong }]}
            >
              <Text style={{ fontFamily: on ? font.semibold : font.regular, fontSize: 15, color: on ? t.primaryText : t.body }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error"; children: ReactNode }) {
  const t = useTheme();
  const err = kind === "error";
  return (
    <View
      accessibilityRole={err ? "alert" : undefined}
      style={{ backgroundColor: err ? t.dangerBg : t.infoBg, borderRadius: radius.md, padding: space.md }}
    >
      <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: err ? t.dangerText : t.infoText }}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg },
  inputWrap: { flexDirection: "row", alignItems: "center", borderRadius: radius.md },
  eye: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center" },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 2 },
  seg: { flex: 1, minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
