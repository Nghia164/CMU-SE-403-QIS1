import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Send } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { conversationMessages, sendMessage, type Message } from "../../../src/data";
import { dateTime } from "../../../src/format";
import { ErrorState, Loading } from "../../../src/kit";
import { OfflineBanner } from "../../../src/net";
import { MIN_TOUCH, font, radius, space, useTheme } from "../../../src/theme";
import { Notice } from "../../../src/ui";
import { useLoad } from "../../../src/useLoad";

const POLL_MS = 5000;

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const q = useLoad(() => conversationMessages(id), [id], { focus: false });
  const [extra, setExtra] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const reload = useRef(q.reload);
  reload.current = q.reload;

  // Không có kênh realtime trên mobile: hỏi lại mỗi 5 giây khi đang xem cuộc trò chuyện (GET đồng thời đánh dấu đã đọc).
  useFocusEffect(
    useCallback(() => {
      void reload.current();
      const timer = setInterval(() => void reload.current(), POLL_MS);
      return () => clearInterval(timer);
    }, []),
  );

  const server = q.data?.items ?? [];
  const known = new Set(server.map((m) => m.id));
  const all = [...server, ...extra.filter((m) => !known.has(m.id))];
  const rows = [...all].reverse(); // FlatList đảo chiều: tin mới nhất ở dưới

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      const m = await sendMessage(id, body);
      setExtra((e) => [...e, m]);
      setText("");
    } catch (e) {
      setError(errorMessage(e)); // giữ nguyên nội dung đã gõ để gửi lại
    } finally {
      setSending(false);
    }
  };

  if (q.loading && !q.data) return <Loading />;
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={q.reload} />;
  const title = q.data?.conversation?.listing_title ?? "Trò chuyện";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}>
      <Stack.Screen options={{ title }} />
      <OfflineBanner />
      <FlatList
        inverted
        data={rows}
        keyExtractor={(m) => m.id ?? ""}
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        ListEmptyComponent={<Text style={{ fontFamily: font.regular, fontSize: 14, color: t.muted, textAlign: "center", transform: [{ scaleY: -1 }] }}>Hãy gửi tin nhắn đầu tiên.</Text>}
        renderItem={({ item: m }) => {
          const mine = m.sender_id === user?.id;
          return (
            <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "82%", backgroundColor: mine ? t.primary : t.card, borderColor: mine ? t.primary : t.border, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 }}>
              <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: mine ? t.onPrimary : t.body }}>{m.body}</Text>
              <Text style={{ fontFamily: font.regular, fontSize: 11, color: mine ? t.onPrimary : t.muted, opacity: 0.8 }}>{dateTime(m.created_at)}</Text>
            </View>
          );
        }}
      />
      {error ? <View style={{ paddingHorizontal: space.lg }}><Notice kind="error">{error}</Notice></View> : null}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm, padding: space.md, paddingBottom: Math.max(insets.bottom, space.md), backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border }}>
        <TextInput
          accessibilityLabel="Nội dung tin nhắn"
          placeholder="Nhập tin nhắn"
          placeholderTextColor={t.subtle}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={1000}
          style={{ flex: 1, maxHeight: 120, minHeight: MIN_TOUCH, borderWidth: 1, borderColor: t.borderStrong, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, fontFamily: font.regular, fontSize: 16, color: t.strong, backgroundColor: t.bg }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gửi"
          accessibilityState={{ disabled: !text.trim() || sending }}
          disabled={!text.trim() || sending}
          onPress={send}
          style={{ width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, backgroundColor: t.primary, alignItems: "center", justifyContent: "center", opacity: !text.trim() || sending ? 0.5 : 1 }}
        >
          <Send size={20} color={t.onPrimary} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
