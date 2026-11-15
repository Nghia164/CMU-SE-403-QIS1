import { Link } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WEB_URL, errorMessage } from "../../src/api";
import { useAuth } from "../../src/auth";
import { font, space, useTheme } from "../../src/theme";
import { Body, Button, Checkbox, H1, Notice, Screen, Segmented, TextField } from "../../src/ui";
import { hasErrors, validateRegister, type FieldErrors } from "../../src/validation";

export default function Register() {
  const { signUp } = useAuth();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"buyer" | "seller">("buyer");
  const [agree, setAgree] = useState(false); // không tick sẵn
  const [age, setAge] = useState(false); // xác nhận từ đủ 16 tuổi, không tick sẵn
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = validateRegister({ name, email, password, agree, age });
    setErrors(e);
    setFormError("");
    if (hasErrors(e)) return;
    setBusy(true);
    try {
      await signUp({ name: name.trim(), email: email.trim(), password, role });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const link = { fontFamily: font.semibold, color: t.primaryText, textDecorationLine: "underline" as const };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl, gap: space.lg }}
        >
          <H1>Tạo tài khoản</H1>
          <TextField label="Tên hiển thị" value={name} onChangeText={setName} error={errors.name} autoComplete="name" textContentType="name" />
          <TextField
            label="Email" value={email} onChangeText={setEmail} error={errors.email}
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" autoCorrect={false}
          />
          <TextField
            label="Mật khẩu" value={password} onChangeText={setPassword} error={errors.password} secure hint="Ít nhất 8 ký tự."
            autoComplete="new-password" textContentType="newPassword"
          />
          <Segmented
            label="Bạn muốn" value={role} onChange={setRole}
            options={[{ value: "buyer", label: "Mua đồ cũ" }, { value: "seller", label: "Bán đồ cũ" }]}
          />
          <Checkbox checked={agree} onChange={setAgree} error={errors.agree}>
            <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: t.body }}>
              Tôi đã đọc và đồng ý với{" "}
              <Text style={link} onPress={() => Linking.openURL(`${WEB_URL}/terms`)}>Điều khoản sử dụng</Text> và{" "}
              <Text style={link} onPress={() => Linking.openURL(`${WEB_URL}/privacy`)}>Chính sách quyền riêng tư</Text>
            </Text>
          </Checkbox>
          <Checkbox checked={age} onChange={setAge} error={errors.age}>
            <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: t.body }}>Tôi xác nhận mình từ đủ 16 tuổi</Text>
          </Checkbox>
          {formError ? <Notice kind="error">{formError}</Notice> : null}
          <Button label="Tạo tài khoản" onPress={submit} loading={busy} />
          <View style={{ alignItems: "center" }}>
            <Body muted>
              Đã có tài khoản?{" "}
              <Link href="/login" style={{ fontFamily: font.semibold, color: t.primaryText }}>
                <Text>Đăng nhập</Text>
              </Link>
            </Body>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
