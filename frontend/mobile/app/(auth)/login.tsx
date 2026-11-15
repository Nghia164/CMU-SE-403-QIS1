import { Link } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { errorMessage } from "../../src/api";
import { useAuth } from "../../src/auth";
import { space, useTheme, font } from "../../src/theme";
import { Body, Button, H1, Notice, Screen, TextField } from "../../src/ui";
import { hasErrors, validateLogin, type FieldErrors } from "../../src/validation";
import { Text } from "react-native";

export default function Login() {
  const { signIn, expired } = useAuth();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = validateLogin(email, password);
    setErrors(e);
    setFormError("");
    if (hasErrors(e)) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl, gap: space.lg }}
        >
          <H1>Đăng nhập</H1>
          {expired && <Notice>Phiên đăng nhập đã hết hạn. Bạn vui lòng đăng nhập lại.</Notice>}
          <TextField
            label="Email" value={email} onChangeText={setEmail} error={errors.email}
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" autoCorrect={false}
          />
          <TextField
            label="Mật khẩu" value={password} onChangeText={setPassword} error={errors.password} secure
            autoComplete="current-password" textContentType="password" onSubmitEditing={submit}
          />
          {formError ? <Notice kind="error">{formError}</Notice> : null}
          <Button label="Đăng nhập" onPress={submit} loading={busy} />
          <View style={{ alignItems: "center", gap: space.sm }}>
            <Link href="/forgot-password" style={{ fontFamily: font.medium, fontSize: 15, color: t.primaryText, paddingVertical: space.md }}>
              Quên mật khẩu?
            </Link>
            <Body muted>
              Chưa có tài khoản?{" "}
              <Link href="/register" style={{ fontFamily: font.semibold, color: t.primaryText }}>
                <Text>Tạo tài khoản</Text>
              </Link>
            </Body>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
