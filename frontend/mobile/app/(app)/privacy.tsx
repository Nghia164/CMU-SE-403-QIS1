import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Share, Text, View } from "react-native";
import { errorMessage } from "../../src/api";
import { useAuth } from "../../src/auth";
import { deleteAccount, exportMyData } from "../../src/data";
import { OfflineBanner } from "../../src/net";
import { font, space, useTheme } from "../../src/theme";
import { Button, Notice, TextField } from "../../src/ui";

/** Quyền của chủ thể dữ liệu: tải bản sao dữ liệu, xóa tài khoản (docs/PRIVACY-POLICY.md mục 8). */
export default function PrivacyScreen() {
  const t = useTheme();
  const { signOut } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");

  const exportData = async () => {
    setExporting(true);
    setExportErr("");
    try {
      const data = await exportMyData();
      // Mở bảng chia sẻ của hệ điều hành để lưu hoặc gửi tệp JSON.
      await Share.share({ title: "Dữ liệu của tôi trên MASM", message: JSON.stringify(data, null, 2) });
    } catch (e) {
      setExportErr(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const remove = async () => {
    if (!password) {
      setDeleteErr("Nhập mật khẩu để xác nhận");
      return;
    }
    setDeleting(true);
    setDeleteErr("");
    try {
      await deleteAccount(password);
      try {
        await signOut(); // phiên đã bị thu hồi phía máy chủ; chỉ để dọn token và thiết bị trên máy
      } catch {
        /* bỏ qua */
      }
    } catch (e) {
      setDeleteErr(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  const body = { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.body } as const;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <OfflineBanner />
        <View style={{ gap: space.sm }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 17, color: t.strong }}>Tải dữ liệu của tôi</Text>
          <Text style={body}>Bản sao gồm hồ sơ, tin đăng, đơn hàng, đánh giá, yêu thích, bản nháp, tin nhắn bạn đã gửi và thông báo. Không gồm mật khẩu.</Text>
          {exportErr ? <Notice kind="error">{exportErr}</Notice> : null}
          <Button label="Tải dữ liệu" variant="secondary" onPress={exportData} loading={exporting} />
        </View>

        <View style={{ gap: space.sm }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 17, color: t.strong }}>Xóa tài khoản</Text>
          <Text style={body}>
            Hồ sơ, giỏ hàng, yêu thích, thông báo và các phiên đăng nhập sẽ bị xóa. Tin đang bán bị gỡ; tên của bạn trên đơn hàng, đánh giá và tin nhắn được ẩn danh.
            Việc này không thể hoàn tác. Nếu còn đơn đã thanh toán hoặc đang giao, bạn cần hoàn tất đơn đó trước.
          </Text>
          {confirming ? (
            <>
              <TextField label="Mật khẩu hiện tại" value={password} onChangeText={setPassword} error={deleteErr} secure autoComplete="current-password" />
              <Button label="Xóa vĩnh viễn" variant="danger" onPress={remove} loading={deleting} />
              <Button label="Hủy" variant="secondary" onPress={() => { setConfirming(false); setPassword(""); setDeleteErr(""); }} />
            </>
          ) : (
            <Button label="Xóa tài khoản" variant="danger" onPress={() => setConfirming(true)} />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
