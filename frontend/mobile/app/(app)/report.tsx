import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { errorMessage } from "../../src/api";
import { report } from "../../src/data";
import { OfflineBanner } from "../../src/net";
import { space } from "../../src/theme";
import { Body, Button, Notice, TextField } from "../../src/ui";

/** Báo cáo tin hoặc người dùng. Backend trả 409 nếu bạn đã báo cáo mục này và vẫn đang được xử lý. */
export default function Report() {
  const { type, id, title } = useLocalSearchParams<{ type: "listing" | "user"; id: string; title?: string }>();
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const n = reason.trim().length;
    setFormError("");
    if (n < 5) return setErr("Mô tả lý do ít nhất 5 ký tự");
    setErr("");
    setBusy(true);
    try {
      await report(type === "user" ? "user" : "listing", id, reason);
      setSent(true);
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <Notice>Cảm ơn bạn. Chúng tôi đã nhận báo cáo và sẽ xem xét sớm.</Notice>
        <Button label="Quay lại" onPress={() => router.back()} />
      </ScrollView>
    );
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <OfflineBanner />
        <Body>Báo cáo {type === "user" ? "người dùng" : "tin"}: {title}</Body>
        <TextField label="Lý do" value={reason} onChangeText={setReason} error={err} multiline maxLength={500} hint="Ví dụ: hàng giả, lừa đảo, nội dung không phù hợp (tối đa 500 ký tự)" />
        {formError ? <Notice kind="error">{formError}</Notice> : null}
        <Button label="Gửi báo cáo" onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
