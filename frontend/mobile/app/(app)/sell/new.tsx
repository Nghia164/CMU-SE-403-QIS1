import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, Images, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { ApiError, errorMessage } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import {
  createListing, deleteDraft, getJob, getQuota, listCategories, listDrafts, regenerate, saveDraft, startJob, uploadPhoto,
  type AIJob, type AIResult, type Category, type Draft, type Quota,
} from "../../../src/data";
import { fmtNum, parseNum, timeAgo, vnd } from "../../../src/format";
import { AiBox, Chip, Loading } from "../../../src/kit";
import { OfflineBanner } from "../../../src/net";
import {
  CONDITIONS, MAX_PHOTOS, checkPhoto, draftToWizard, emptyWizard, parseHashtags, parseWizard, validateListing,
  type Condition, type ListingErrors, type PickedPhoto, type WizardState,
} from "../../../src/sell";
import { readJSON, remove, writeJSON } from "../../../src/storage";
import { MIN_TOUCH, font, radius, space, useTheme } from "../../../src/theme";
import { Body, Button, Checkbox, H1, Notice, TextField } from "../../../src/ui";

const STEPS = ["Ảnh", "AI phân tích", "Soạn tin", "Xem lại và đăng"];
const draftKey = (uid: string) => `masm_wizard_v1_${uid}`;

interface Saved { state: WizardState; result: AIResult | null; savedAt: string }

export default function NewListing() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const uid = user?.id ?? "anon";

  const [s, setS] = useState<WizardState>(emptyWizard());
  const [result, setResult] = useState<AIResult | null>(null);
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [job, setJob] = useState<AIJob | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [photoErr, setPhotoErr] = useState("");
  const [aiError, setAiError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [regen, setRegen] = useState(false);
  const [variant, setVariant] = useState(1);
  const [pollKey, setPollKey] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<ListingErrors>({});
  const [publishing, setPublishing] = useState(false);
  const [publishErr, setPublishErr] = useState("");
  const [done, setDone] = useState<string | null>(null);

  // Bản nháp có thể tiếp tục: bản trên máy (kể cả khi mất mạng) và các bản trên máy chủ.
  const [local, setLocal] = useState<Saved | null>(null);
  const [remote, setRemote] = useState<Draft[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const patch = useCallback((p: Partial<WizardState>) => setS((cur) => ({ ...cur, ...p })), []);

  useEffect(() => {
    (async () => {
      const raw = await readJSON<{ state?: unknown; result?: AIResult | null; savedAt?: string }>(draftKey(uid));
      const st = raw ? parseWizard(JSON.stringify(raw.state)) : null;
      if (st && raw) setLocal({ state: st, result: raw.result && typeof raw.result === "object" ? raw.result : null, savedAt: raw.savedAt ?? "" });
      setHydrated(true);
    })();
    listCategories().then((c) => setCats(c)).catch(() => {});
    getQuota().then(setQuota).catch(() => {});
    listDrafts().then(setRemote).catch(() => {});
  }, [uid]);

  const started = !!(s.title || s.desc || s.keys.length || photos.length || s.step > 0 || s.manual);

  // Tự lưu bản nháp trên máy sau mỗi thay đổi (chờ 600ms để không ghi liên tục khi gõ).
  // Khi còn bản nháp cũ chưa được chọn (tiếp tục hay bỏ) thì chưa ghi đè lên nó.
  useEffect(() => {
    if (!hydrated || done || !started || local) return;
    const timer = setTimeout(() => void writeJSON(draftKey(uid), { state: s, result, savedAt: new Date().toISOString() }), 600);
    return () => clearTimeout(timer);
  }, [s, result, hydrated, done, started, local, uid]);

  /** Phản chiếu lên máy chủ để xem được ở thiết bị khác; lỗi (mất mạng) không chặn người bán vì đã có bản trên máy. */
  const mirror = useCallback(async (next: WizardState, res: AIResult | null) => {
    try {
      const id = await saveDraft(next.draftId, {
        job_id: next.jobId ?? undefined,
        image_keys: next.keys,
        ai: res ?? undefined,
        form: { title: next.title, desc: next.desc, tags: next.tags, price: next.price, category: next.category, cond: next.cond, location: next.location, step: next.step, manual: next.manual },
      });
      if (id && id !== next.draftId) setS((cur) => ({ ...cur, draftId: id }));
    } catch {
      /* đã có bản trên máy */
    }
  }, []);

  const go = (step: number) => {
    setLocal(null); // đã đi tiếp: coi như bắt đầu bản mới, bản nháp cũ trên máy được thay thế
    const next = { ...s, step };
    setS(next);
    void mirror(next, result);
  };

  /* ---------- Bước 0: ảnh ---------- */
  const addAssets = (assets: ImagePicker.ImagePickerAsset[]) => {
    setPhotoErr("");
    const picked: PickedPhoto[] = assets.map((a) => ({ uri: a.uri, mimeType: a.mimeType ?? "image/jpeg", fileSize: a.fileSize, fileName: a.fileName }));
    const bad = picked.map(checkPhoto).find(Boolean);
    const good = picked.filter((p) => !checkPhoto(p));
    const room = MAX_PHOTOS - photos.length;
    if (bad) setPhotoErr(bad);
    else if (good.length > room) setPhotoErr(`AI nhận tối đa ${MAX_PHOTOS} ảnh mỗi lần.`);
    if (good.length) {
      setPhotos((p) => [...p, ...good.slice(0, room)]);
      patch({ keys: [], jobId: null }); // ảnh đổi thì ảnh đã tải lên không còn khớp
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setPhotoErr("Bạn chưa cho phép dùng máy ảnh. Bật lại trong Cài đặt của điện thoại, hoặc chọn ảnh từ thư viện.");
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (!r.canceled) addAssets(r.assets);
  };
  const pickPhotos = async () => {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return setPhotoErr(`AI nhận tối đa ${MAX_PHOTOS} ảnh mỗi lần.`);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: room, quality: 0.8 });
    if (!r.canceled) addAssets(r.assets);
  };
  const removePhoto = (i: number) => {
    setPhotos((p) => p.filter((_, j) => j !== i));
    patch({ keys: [], jobId: null });
  };

  /* ---------- Bước 1: tải ảnh, tạo job rồi hỏi tiến độ ---------- */
  const startAnalysis = async () => {
    setLocal(null);
    setAiError("");
    setUploading(true);
    try {
      const keys = s.keys.length ? s.keys : await Promise.all(photos.map(uploadPhoto));
      const id = await startJob(keys);
      const next = { ...s, keys, jobId: id, step: 1, manual: false };
      setS(next);
      setJob(null);
      setResult(null);
      setPollKey((k) => k + 1);
      getQuota().then(setQuota).catch(() => {});
      void mirror(next, null);
    } catch (e) {
      // Hết lượt, AI lỗi hoặc tải ảnh lỗi: không chặn người bán, vẫn đăng thủ công được.
      setAiError(errorMessage(e));
      if (e instanceof ApiError && (e.status === 429 || e.status === 503)) getQuota().then(setQuota).catch(() => {});
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (s.step !== 1 || s.manual || !s.jobId) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const j = await getJob(s.jobId!);
        if (stop) return;
        setJob(j);
        if (j.status === "SUCCEEDED" || j.status === "FAILED") return;
      } catch (e) {
        if (stop) return;
        setAiError(errorMessage(e));
        return; // dừng hỏi; người bán bấm "Thử lại" hoặc nhập thủ công
      }
      timer = setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [s.step, s.manual, s.jobId, pollKey]);

  // AI xong: điền sẵn bằng gợi ý (vẫn là đề xuất, người bán sửa được) rồi sang bước soạn tin.
  useEffect(() => {
    const r = job?.result;
    if (job?.status === "SUCCEEDED" && r && !result && s.step === 1) {
      setResult(r);
      const next: WizardState = {
        ...s, step: 2,
        title: r.titles?.[0] ?? "", desc: r.descriptions?.[0] ?? "", tags: r.hashtags?.[0] ?? "",
        price: r.price_optimal ?? 0,
        category: r.product?.category && cats.some((c) => c.value === r.product!.category) ? r.product.category : s.category,
      };
      setS(next);
      void mirror(next, r);
    }
  }, [job, result, s, cats, mirror]);

  const goManual = () => {
    setLocal(null);
    setResult(null);
    setAiError("");
    setS((cur) => ({ ...cur, manual: true, step: 2 }));
  };

  const regenContent = async () => {
    if (!result?.product) return;
    setRegen(true);
    setAiError("");
    try {
      const n = variant + 1;
      const r = await regenerate(result.product, result.price_optimal, n);
      setVariant(n);
      setS((cur) => ({ ...cur, title: r.titles?.[0] ?? cur.title, desc: r.descriptions?.[0] ?? cur.desc, tags: r.hashtags?.[0] ?? cur.tags }));
    } catch (e) {
      setAiError(errorMessage(e)); // không trừ lượt; nội dung hiện tại giữ nguyên
    } finally {
      setRegen(false);
    }
  };

  /* ---------- Tiếp tục bản nháp ---------- */
  const resumeLocal = (d: Saved) => {
    setS(d.state);
    setResult(d.result);
    setLocal(null);
    if (d.state.step === 1 && d.state.jobId && !d.result && !d.state.manual) setPollKey((k) => k + 1);
  };
  const resumeRemote = (d: Draft) => {
    const w = draftToWizard(d);
    const ai = d.ai && Object.keys(d.ai).length ? (d.ai as AIResult) : null;
    if (w.jobId && !ai && !w.manual) {
      setS({ ...w, step: 1 });
      setPollKey((k) => k + 1);
    } else setS(w);
    setResult(ai);
    setRemote([]);
    setLocal(null);
  };
  const discardLocal = async () => {
    await remove(draftKey(uid));
    setLocal(null);
  };
  const discardRemote = async (id: string) => {
    try {
      await deleteDraft(id);
      setRemote((r) => r.filter((d) => d.id !== id));
    } catch (e) {
      setAiError(errorMessage(e));
    }
  };

  /* ---------- Bước 3: đăng ---------- */
  const publish = async () => {
    const e = validateListing({ title: s.title, desc: s.desc, price: s.price, category: s.category, location: s.location, confirmed });
    setErrors(e);
    setPublishErr("");
    if (Object.keys(e).length) return;
    setPublishing(true);
    try {
      const usingAI = !s.manual && !!result;
      // Đăng thủ công chưa tải ảnh lên lúc phân tích: tải ngay bây giờ để tin có ảnh.
      const keys = s.keys.length ? s.keys : await Promise.all(photos.map(uploadPhoto));
      const l = await createListing({
        title: s.title.trim(), description: s.desc.trim(), price: s.price, condition: s.cond, location: s.location.trim(),
        category: s.category, hashtags: parseHashtags(s.tags), ai_generated: usingAI, job_id: usingAI ? (s.jobId ?? undefined) : undefined,
        image_keys: keys,
      });
      if (s.draftId) void deleteDraft(s.draftId).catch(() => {});
      await remove(draftKey(uid));
      setDone(l.id);
    } catch (err) {
      setPublishErr(errorMessage(err));
    } finally {
      setPublishing(false);
    }
  };

  if (done) {
    return (
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <H1>Đã đăng tin!</H1>
        <Body muted>Tin của bạn đã hiển thị ngay. Bạn có thể ẩn hoặc xem lại bất kỳ lúc nào trong “Bán hàng”.</Body>
        <Button label="Xem tin vừa đăng" onPress={() => router.replace(`/listing/${done}`)} />
        <Button label="Về Bán hàng" variant="secondary" onPress={() => router.replace("/sell")} />
      </ScrollView>
    );
  }
  if (!hydrated) return <Loading />;

  const outOfQuota = quota !== null && quota.remaining <= 0;
  const aiDone = job?.status === "SUCCEEDED";
  const aiFailed = job?.status === "FAILED";
  const pct = job ? Math.round(job.progress > 1 ? job.progress : job.progress * 100) : 0;
  const customPrice = !!result && s.price !== result.price_quick && s.price !== result.price_optimal;
  const remoteOthers = remote.filter((d) => d.id !== local?.state.draftId);
  const showResume = s.step === 0 && (local || remoteOthers.length > 0);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}>
        <OfflineBanner />
        <Text accessibilityLabel={`Bước ${s.step + 1} trên 4: ${STEPS[s.step]}`} style={{ fontFamily: font.medium, fontSize: 14, color: t.muted }}>
          Bước {s.step + 1}/4 · {STEPS[s.step]}
        </Text>
        {aiError ? <Notice kind="error">{aiError}</Notice> : null}

        {/* ---- Bước 0 ---- */}
        {s.step === 0 && (
          <>
            {showResume && (
              <View style={{ gap: space.sm }}>
                <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 16, color: t.strong }}>Bản nháp của bạn</Text>
                {local && (
                  <DraftCard
                    title={local.state.title || "Chưa có tiêu đề"}
                    note={`Lưu trên máy${local.savedAt ? ` · ${timeAgo(local.savedAt)}` : ""}`}
                    onResume={() => resumeLocal(local)}
                    onDiscard={discardLocal}
                  />
                )}
                {remoteOthers.map((d) => {
                  const f = (d.form ?? {}) as { title?: string };
                  return <DraftCard key={d.id} title={f.title || "Chưa có tiêu đề"} note={`Đã lưu trên máy chủ · ${timeAgo(d.updated_at)}`} onResume={() => resumeRemote(d)} onDiscard={() => discardRemote(d.id ?? "")} />;
                })}
              </View>
            )}

            <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.body }}>
              Chụp hoặc chọn tối đa {MAX_PHOTOS} ảnh. AI sẽ gợi ý tiêu đề, mô tả và giá để bạn xem lại; bạn luôn là người quyết định nội dung đăng.
            </Text>
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <View style={{ flex: 1 }}><Button label="Chụp ảnh" variant="secondary" onPress={takePhoto} disabled={photos.length >= MAX_PHOTOS} /></View>
              <View style={{ flex: 1 }}><Button label="Chọn từ thư viện" variant="secondary" onPress={pickPhotos} disabled={photos.length >= MAX_PHOTOS} /></View>
            </View>
            {photoErr ? <Notice kind="error">{photoErr}</Notice> : null}
            {photos.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {photos.map((p, i) => (
                  <View key={p.uri} style={{ width: 92, height: 92 }}>
                    <Image source={{ uri: p.uri }} accessibilityLabel={`Ảnh ${i + 1}`} style={{ width: 92, height: 92, borderRadius: radius.md, backgroundColor: t.sunken }} />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Xóa ảnh ${i + 1}`}
                      onPress={() => removePhoto(i)}
                      hitSlop={8}
                      style={{ position: "absolute", top: -6, right: -6, width: 28, height: 28, borderRadius: 14, backgroundColor: t.card, borderWidth: 1, borderColor: t.borderStrong, alignItems: "center", justifyContent: "center" }}
                    >
                      <X size={16} color={t.strong} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            {quota ? (
              <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>
                Hôm nay còn {quota.remaining}/{quota.limit} lượt gợi ý AI{outOfQuota ? ". Bạn vẫn đăng tin thủ công được." : "."}
              </Text>
            ) : null}
            <Button label="Để AI soạn tin" onPress={startAnalysis} loading={uploading} disabled={photos.length === 0 || outOfQuota} />
            <Button label="Nhập thông tin thủ công" variant="ghost" onPress={goManual} />
          </>
        )}

        {/* ---- Bước 1 ---- */}
        {s.step === 1 && (
          <View style={{ gap: space.md }}>
            <AiBox title="AI đang phân tích ảnh">
              <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 8, borderRadius: 4, backgroundColor: t.sunken, overflow: "hidden" }}>
                <View style={{ width: `${pct}%`, height: 8, backgroundColor: t.aiBorder }} />
              </View>
              {(job?.steps ?? []).map((st, i) => (
                <Text key={i} style={{ fontFamily: st.status === "running" ? font.semibold : font.regular, fontSize: 14, color: t.aiText }}>
                  {st.status === "done" ? "✓ " : st.status === "error" ? "✕ " : st.status === "running" ? "… " : "· "}
                  {st.label}
                </Text>
              ))}
              {!job ? <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.aiText }}>Đang bắt đầu…</Text> : null}
            </AiBox>
            {aiFailed ? <Notice kind="error">{job?.error || "AI chưa soạn được gợi ý. Bạn nhập thông tin thủ công hoặc thử lại sau."}</Notice> : null}
            {aiError && !aiFailed && !aiDone ? <Button label="Thử lại" variant="secondary" onPress={() => { setAiError(""); setPollKey((k) => k + 1); }} /> : null}
            <Button label="Nhập thông tin thủ công" variant="secondary" onPress={goManual} />
          </View>
        )}

        {/* ---- Bước 2 ---- */}
        {s.step === 2 && (
          <View style={{ gap: space.lg }}>
            {result ? (
              <AiBox>
                <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: t.aiText }}>
                  Nội dung bên dưới do AI gợi ý. Bạn xem lại, sửa cho đúng với món đồ thật rồi mới đăng.
                </Text>
                {result.warnings?.map((w, i) => <Text key={i} style={{ fontFamily: font.medium, fontSize: 13, color: t.aiText }}>Lưu ý: {w}</Text>)}
                {result.product?.name ? <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.aiText }}>Nhận diện: {result.product.name}{result.confidence ? ` (độ tin cậy ${Math.round(result.confidence * 100)}%)` : ""}</Text> : null}
                <Button label={regen ? "Đang tạo lại" : "Tạo lại nội dung bằng AI"} variant="secondary" loading={regen} onPress={regenContent} />
              </AiBox>
            ) : null}

            <View style={{ gap: space.sm }}>
              <TextField label="Tiêu đề" value={s.title} onChangeText={(v) => patch({ title: v })} error={errors.title} maxLength={120} hint={`${[...s.title.trim()].length}/120 ký tự`} />
              {(result?.titles?.length ?? 0) > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityLabel="Tiêu đề AI gợi ý khác">
                  {result!.titles!.map((x, i) => <Chip key={i} label={`Gợi ý ${i + 1}`} selected={s.title === x} onPress={() => patch({ title: x })} />)}
                </ScrollView>
              )}
            </View>
            <View style={{ gap: space.sm }}>
              <TextField label="Mô tả" value={s.desc} onChangeText={(v) => patch({ desc: v })} error={errors.desc} multiline maxLength={2000} hint={`${[...s.desc].length}/2000 ký tự`} />
              {(result?.descriptions?.length ?? 0) > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityLabel="Mô tả AI gợi ý khác">
                  {result!.descriptions!.map((x, i) => <Chip key={i} label={`Gợi ý ${i + 1}`} selected={s.desc === x} onPress={() => patch({ desc: x })} />)}
                </ScrollView>
              )}
            </View>
            <TextField label="Hashtag" value={s.tags} onChangeText={(v) => patch({ tags: v })} autoCapitalize="none" hint="Cách nhau bằng dấu cách, mỗi từ bắt đầu bằng #, tối đa 10" />

            {result && (
              <AiBox title="Giá AI đề xuất">
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  <View style={{ flex: 1 }}>
                    <Chip label={`Bán nhanh ${vnd(result.price_quick ?? 0)}`} selected={s.price === result.price_quick} onPress={() => patch({ price: result.price_quick ?? 0 })} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Chip label={`Tối ưu ${vnd(result.price_optimal ?? 0)}`} selected={s.price === result.price_optimal} onPress={() => patch({ price: result.price_optimal ?? 0 })} />
                  </View>
                </View>
                {result.basis ? <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 19, color: t.aiText }}>{result.basis}</Text> : null}
                {customPrice ? <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.aiText }}>Bạn đang dùng giá riêng, khác gợi ý của AI.</Text> : null}
              </AiBox>
            )}
            <TextField label="Giá bán (₫)" value={fmtNum(s.price)} onChangeText={(v) => patch({ price: parseNum(v) })} keyboardType="number-pad" error={errors.price} />

            <View style={{ gap: space.sm }}>
              <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.body }}>Danh mục</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {cats.map((c) => <Chip key={c.value} label={c.label} selected={s.category === c.value} onPress={() => patch({ category: c.value })} />)}
              </View>
              {errors.category ? <Text accessibilityRole="alert" style={{ fontFamily: font.regular, fontSize: 13, color: t.dangerText }}>{errors.category}</Text> : null}
            </View>
            <View style={{ gap: space.sm }}>
              <Text style={{ fontFamily: font.medium, fontSize: 14, color: t.body }}>Tình trạng</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {CONDITIONS.map((c) => <Chip key={c} label={c} selected={s.cond === c} onPress={() => patch({ cond: c as Condition })} />)}
              </View>
            </View>
            <TextField label="Khu vực" value={s.location} onChangeText={(v) => patch({ location: v })} hint="Ví dụ: Quận 3, TP. Hồ Chí Minh" />
            <Button label="Tiếp tục" onPress={() => {
              const e = validateListing({ title: s.title, desc: s.desc, price: s.price, category: s.category, location: s.location, confirmed: true });
              setErrors(e);
              if (!e.title && !e.desc && !e.price && !e.category) go(3);
            }} />
            <Button label="Quay lại chọn ảnh" variant="ghost" onPress={() => go(0)} />
          </View>
        )}

        {/* ---- Bước 3 ---- */}
        {s.step === 3 && (
          <View style={{ gap: space.lg }}>
            <View style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm }}>
              <Text style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 27, color: t.strong }}>{s.title}</Text>
              <Text style={{ fontFamily: font.bold, fontSize: 22, color: t.strong }}>{vnd(s.price)}</Text>
              <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.muted }}>
                {[s.cond, cats.find((c) => c.value === s.category)?.label, s.location].filter(Boolean).join(" · ")}
              </Text>
              {s.desc ? <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.body }}>{s.desc}</Text> : null}
              {parseHashtags(s.tags).length ? <Text style={{ fontFamily: font.regular, fontSize: 14, color: t.primaryText }}>{parseHashtags(s.tags).join("  ")}</Text> : null}
            </View>
            <Checkbox checked={confirmed} onChange={setConfirmed} error={errors.confirmed}>
              <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: t.body }}>
                Tôi đã xem lại toàn bộ nội dung{result ? " (kể cả phần do AI gợi ý)" : ""} và chịu trách nhiệm về thông tin đã nhập.
              </Text>
            </Checkbox>
            {publishErr ? <Notice kind="error">{publishErr}</Notice> : null}
            <Button label="Đăng tin" onPress={publish} loading={publishing} />
            <Button label="Quay lại chỉnh sửa" variant="ghost" onPress={() => go(2)} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DraftCard({ title, note, onResume, onDiscard }: { title: string; note: string; onResume: () => void; onDiscard: () => void }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm }}>
      <Text numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 15, color: t.strong }}>{title}</Text>
      <Text style={{ fontFamily: font.regular, fontSize: 13, color: t.muted }}>{note}</Text>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <View style={{ flex: 1 }}><Button label="Tiếp tục" onPress={onResume} /></View>
        <View style={{ flex: 1 }}><Button label="Xóa nháp" variant="secondary" onPress={onDiscard} /></View>
      </View>
    </View>
  );
}
