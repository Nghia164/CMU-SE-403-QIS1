import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { errorMessage } from "../../src/api";
import { useAuth } from "../../src/auth";
import { updateMe } from "../../src/data";
import { isPhone } from "../../src/format";
import { OfflineBanner } from "../../src/net";
import { space } from "../../src/theme";
import { Button, Notice, TextField } from "../../src/ui";

export default function ProfileEdit() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState(user?.address ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 60) e.name = "Tên hiển thị từ 2 đến 60 ký tự";
    if (phone.trim() && !isPhone(phone)) e.phone = "Số điện thoại chưa đúng, ví dụ 0912345678";
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await updateMe({ name: name.trim(), phone: phone.replace(/\s/g, ""), address: address.trim(), bio: bio.trim() });
      await refreshUser();
      router.back();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <OfflineBanner />
        <TextField label="Tên hiển thị" value={name} onChangeText={setName} error={errors.name} maxLength={60} />
        <TextField label="Số điện thoại" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" hint="Để trống nếu không muốn lưu" />
        <TextField label="Địa chỉ" value={address} onChangeText={setAddress} maxLength={200} multiline />
        <TextField label="Giới thiệu" value={bio} onChangeText={setBio} maxLength={300} multiline hint={`${bio.length}/300 ký tự. Hiện ở trang người bán công khai.`} />
        {formError ? <Notice kind="error">{formError}</Notice> : null}
        <Button label="Lưu thay đổi" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
