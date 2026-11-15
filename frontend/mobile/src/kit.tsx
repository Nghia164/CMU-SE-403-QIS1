/** Thành phần giao diện cho các màn mua/bán (F3 đến F5). Thành phần nền (Button, TextField...) nằm trong ui.tsx. */
import { ChevronRight, Heart, Package, Sparkles, Star } from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { useState } from "react";
import type { Listing } from "./data";
import { LISTING_STATUS, timeAgo, vnd } from "./format";
import { MIN_TOUCH, font, radius, space, useTheme } from "./theme";
import { Button } from "./ui";

export function Loading({ label = "Đang tải" }: { label?: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl }}>
      <ActivityIndicator color={t.primary} size="large" accessibilityLabel={label} />
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: { label: string; onPress: () => void } }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", padding: space.xxl, gap: space.sm }}>
      <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 18, color: t.strong, textAlign: "center" }}>{title}</Text>
      {body ? <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.muted, textAlign: "center" }}>{body}</Text> : null}
      {action ? <View style={{ alignSelf: "stretch", marginTop: space.md }}><Button label={action.label} onPress={action.onPress} /></View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="alert" style={{ alignItems: "center", padding: space.xxl, gap: space.md }}>
      <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.dangerText, textAlign: "center" }}>{message}</Text>
      <Button label="Thử lại" variant="secondary" onPress={onRetry} />
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={{
        minHeight: MIN_TOUCH, paddingHorizontal: space.lg, borderRadius: radius.lg, justifyContent: "center",
        borderWidth: 1, borderColor: selected ? t.primary : t.borderStrong, backgroundColor: selected ? t.primarySoft : t.card,
      }}
    >
      <Text style={{ fontFamily: selected ? font.semibold : font.regular, fontSize: 14, color: selected ? t.primaryText : t.body }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "primary" | "danger" }) {
  const t = useTheme();
  const bg = tone === "primary" ? t.primarySoft : tone === "danger" ? t.dangerBg : t.sunken;
  const fg = tone === "primary" ? t.primaryText : tone === "danger" ? t.dangerText : t.muted;
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 2 }}>
      <Text style={{ fontFamily: font.medium, fontSize: 12, color: fg }}>{label}</Text>
    </View>
  );
}

export function listingTone(status: string): "neutral" | "primary" | "danger" {
  return status === "active" ? "primary" : status === "removed" || status === "rejected" ? "danger" : "neutral";
}

/** Ảnh đại diện của tin (ảnh thu nhỏ); không có ảnh hoặc ảnh lỗi thì hiện biểu tượng. */
export function ListingThumb({ l, size }: { l: Listing; size: number }) {
  const t = useTheme();
  const [bad, setBad] = useState(false);
  const uri = l.images?.[0]?.thumb_url;
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: t.sunken, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {uri && !bad ? (
        <Image source={{ uri }} accessibilityIgnoresInvertColors style={{ width: size, height: size }} resizeMode="cover" onError={() => setBad(true)} />
      ) : (
        <Package size={Math.round(size * 0.4)} color={t.subtle} />
      )}
    </View>
  );
}

export function ListingCard({
  l, onPress, saved, onToggleSave,
}: { l: Listing; onPress: () => void; saved?: boolean; onToggleSave?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.card, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border, overflow: "hidden" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${l.title}, ${vnd(l.price)}, ${l.condition}${l.status === "sold" ? ", đã bán" : ""}`}
        onPress={onPress}
        style={{ flexDirection: "row", gap: space.md, padding: space.md, minHeight: 96 }}
      >
        <ListingThumb l={l} size={72} />
        <View style={{ flex: 1, gap: space.xs, paddingRight: onToggleSave ? MIN_TOUCH : 0 }}>
          <Text numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: t.strong }}>{l.title}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 17, color: t.strong }}>{vnd(l.price)}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
            <Badge label={l.condition} />
            {l.status !== "active" ? <Badge label={LISTING_STATUS[l.status] ?? l.status} tone={listingTone(l.status)} /> : null}
            <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12, color: t.muted }}>
              {[l.location, timeAgo(l.created_at)].filter(Boolean).join(" · ")}
            </Text>
          </View>
        </View>
      </Pressable>
      {onToggleSave ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
          accessibilityState={{ selected: !!saved }}
          onPress={onToggleSave}
          style={{ position: "absolute", top: 0, right: 0, width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center" }}
        >
          <Heart size={20} color={saved ? t.danger : t.muted} fill={saved ? t.danger : "transparent"} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Dòng điều hướng trong danh sách cài đặt/hồ sơ. */
export function LinkRow({
  label, detail, icon: Icon, onPress, badge,
}: { label: string; detail?: string; icon?: ComponentType<{ size?: number; color?: string }>; onPress: () => void; badge?: number }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, backgroundColor: t.card }}
    >
      {Icon ? <Icon size={20} color={t.muted} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.medium, fontSize: 16, color: t.strong }}>{label}</Text>
        {detail ? <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>{detail}</Text> : null}
      </View>
      {badge ? (
        <View accessibilityLabel={`${badge} chưa đọc`} style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: t.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 12, color: t.onPrimary }}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : null}
      <ChevronRight size={18} color={t.subtle} />
    </Pressable>
  );
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      {title ? <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 14, color: t.muted, paddingHorizontal: space.lg }}>{title}</Text> : null}
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.border, gap: 1, backgroundColor: t.border }}>{children}</View>
    </View>
  );
}

export function Stars({ value, onChange, size = 20 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  const t = useTheme();
  return (
    <View
      accessibilityRole={onChange ? "adjustable" : "image"}
      accessibilityLabel={`${value} trên 5 sao`}
      style={{ flexDirection: "row", gap: onChange ? space.xs : 2 }}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star size={size} color={n <= value ? t.aiBorder : t.borderStrong} fill={n <= value ? t.aiBorder : "transparent"} />;
        return onChange ? (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} sao`} onPress={() => onChange(n)} style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center" }}>
            {icon}
          </Pressable>
        ) : (
          <View key={n}>{icon}</View>
        );
      })}
    </View>
  );
}

/** Khung gợi ý của AI: amber chỉ dùng ở đây (DESIGN-SYSTEM). */
export function AiBox({ title = "Gợi ý của AI", children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.aiBg, borderColor: t.aiBorder, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
        <Sparkles size={16} color={t.aiText} />
        <Text style={{ fontFamily: font.semibold, fontSize: 13, color: t.aiText }}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function Field({ label, value }: { label: string; value?: string }) {
  const t = useTheme();
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>{label}</Text>
      <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: t.body }}>{value}</Text>
    </View>
  );
}
