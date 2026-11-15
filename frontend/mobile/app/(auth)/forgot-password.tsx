import { Link } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage, unwrap } from "../../src/api";
import { font, space, useTheme } from "../../src/theme";
import { Body, Button, H1, Notice, Screen, TextField } from "../../src/ui";
import { validateLogin } from "../../src/validation";

export default function ForgotPassword() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    const e = validateLogin(email, "12345678");
    if (e.email) return setError(e.email);
    setBusy(true);
    try {
      unwrap(await api.POST("/auth/forgot-password", { body: { email: email.trim() } }));
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl, gap: space.lg }}
      >
        <H1>Quên mật khẩu</H1>
        {sent ? (
          <Notice>Nếu email này có tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu trong ít phút.</Notice>
        ) : (
          <>
            <Body muted>Nhập email đã đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.</Body>
            <TextField
              label="Email" value={email} onChangeText={setEmail}
              keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" autoCorrect={false}
            />
            {error ? <Notice kind="error">{error}</Notice> : null}
            <Button label="Gửi hướng dẫn" onPress={submit} loading={busy} />
          </>
        )}
        <View style={{ alignItems: "center" }}>
          <Link href="/login" style={{ fontFamily: font.medium, fontSize: 15, color: t.primaryText, paddingVertical: space.md }}>
            <Text>Quay lại đăng nhập</Text>
          </Link>
        </View>
      </ScrollView>
    </Screen>
  );
}
