'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Draft } from '@api/index';
import { api, errorMessage, ApiError, unwrap } from '@/lib/client';
import { getJob, getQuota, regenerate, startJob, uploadImage, checkImage, type AIJob, type AIResult, type Quota } from '@/lib/ai';
import { listCategories, type Category } from '@/lib/api';
import { fmtNum, vnd } from '@/lib/format';
import { AiBadge, AiPriceRange, AiProgress, AiSuggestion, Badge, Button, Card, Icon, Input, ListingWizard, PhotoUploader, Price, PublishConfirm, Select } from './ds';
import { RequireAuth } from './RequireAuth';

interface Photo {
  id: number;
  src: string;
  alt: string;
  file: File;
}

const CONDITIONS = ['Mới', 'Như mới', 'Tốt', 'Khá', 'Cũ'];
const MAX_PHOTOS = 5; // giới hạn của /ai/jobs

/* ---------- Trường do AI gợi ý: amber khi còn là gợi ý, mất amber khi người bán sửa ---------- */
function AiField({
  label,
  value,
  onChange,
  variants,
  multiline,
  onRegenerate,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  variants: string[];
  multiline?: boolean;
  /** Tạo lại bằng AI (gọi backend); không có thì xoay vòng các bản đã có */
  onRegenerate?: (next: number) => Promise<string | null>;
}) {
  const [edit, setEdit] = useState(false);
  const [regen, setRegen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [err, setErr] = useState('');

  if (edit) {
    return (
      <div className="stack stack--xs">
        <Input label={label} value={value} onChange={(e) => onChange(e.target.value)} multiline={multiline} rows={4} autoFocus />
        <Button
          variant="quiet"
          size="sm"
          icon="sparkles"
          className="self-start"
          onClick={() => {
            onChange(variants[idx] ?? variants[0] ?? value);
            setEdit(false);
          }}
        >
          Khôi phục gợi ý AI
        </Button>
      </div>
    );
  }
  return (
    <div className="stack stack--xs">
      <AiSuggestion
        label={label}
        regenerating={regen}
        onEdit={() => setEdit(true)}
        onRegenerate={async () => {
          setRegen(true);
          setErr('');
          const n = idx + 1;
          try {
            const fresh = onRegenerate ? await onRegenerate(n) : null;
            const next = fresh ?? variants[n % Math.max(variants.length, 1)] ?? value;
            setIdx(n);
            onChange(next);
          } catch (e) {
            setErr(errorMessage(e));
          } finally {
            setRegen(false);
          }
        }}
      >
        <span className={multiline ? 'ai-text ai-text--sm' : 'ai-text'}>{value}</span>
      </AiSuggestion>
      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

export function SellWizard() {
  return (
    <RequireAuth role="seller">
      <WizardInner />
    </RequireAuth>
  );
}

function WizardInner() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoErr, setPhotoErr] = useState('');
  const [keys, setKeys] = useState<string[]>([]);
  const [job, setJob] = useState<AIJob | null>(null);
  const [aiError, setAiError] = useState('');
  const [manual, setManual] = useState(false);
  const [result, setResult] = useState<AIResult | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [tags, setTags] = useState('');
  const [price, setPrice] = useState(0);
  const [pick, setPick] = useState<'quick' | 'optimal'>('optimal');
  const [priceRegen, setPriceRegen] = useState(false);
  const [category, setCategory] = useState('khac');
  const [cond, setCond] = useState('Tốt');
  const [location, setLocation] = useState('');
  const [ok, setOk] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishErr, setPublishErr] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const jobId = useRef<string | null>(null);
  const photoUrls = useRef<string[]>([]);

  useEffect(() => () => photoUrls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  useEffect(() => {
    listCategories().then((c) => setCategories(c.filter((x) => x.value !== 'all')));
    getQuota().then(setQuota);
    api.GET('/drafts').then((r) => setDrafts(r.data?.items ?? []));
  }, []);

  /* ---------- Bản nháp: lưu để rời trang quay lại vẫn còn (UC.04, US-2.9) ---------- */
  const saveDraft = useCallback(
    async (nextStep: number, extra: { job?: string | null; keys?: string[] } = {}) => {
      const body = {
        job_id: extra.job ?? jobId.current ?? undefined,
        image_keys: extra.keys ?? keys,
        ai: result ? (result as unknown as Record<string, unknown>) : undefined,
        form: { title, desc, tags, price, category, cond, location, step: nextStep, manual },
      };
      try {
        if (draftId) unwrap(await api.PUT("/drafts/{id}", { params: { path: { id: draftId } }, body: body as never }));
        else setDraftId(unwrap(await api.POST("/drafts", { body: body as never })).id ?? null);
      } catch {
        /* nháp là tiện ích: lỗi lưu không chặn người bán */
      }
    },
    [draftId, keys, result, title, desc, tags, price, category, cond, location, manual],
  );

  const resume = async (d: Draft) => {
    const f = (d.form ?? {}) as Record<string, unknown>;
    setDraftId(d.id ?? null);
    setTitle(String(f.title ?? ''));
    setDesc(String(f.desc ?? ''));
    setTags(String(f.tags ?? ''));
    setPrice(Number(f.price ?? 0));
    setCategory(String(f.category ?? 'khac'));
    setCond(String(f.cond ?? 'Tốt'));
    setLocation(String(f.location ?? ''));
    setManual(Boolean(f.manual));
    setKeys(d.image_keys ?? []);
    if (d.ai && Object.keys(d.ai).length) setResult(d.ai as AIResult);
    jobId.current = d.job_id ?? null;
    setDrafts([]);
    const target = Math.min(Number(f.step ?? 2), 3);
    if (d.job_id && !(d.ai && Object.keys(d.ai).length) && !f.manual) {
      // AI chưa xong lúc rời trang: tiếp tục theo dõi job
      setStep(1);
      try {
        setJob(await getJob(d.job_id));
      } catch (e) {
        setAiError(errorMessage(e));
      }
    } else setStep(target >= 2 ? target : 2);
  };
  const discard = async (id: string) => {
    await api.DELETE('/drafts/{id}', { params: { path: { id } } });
    setDrafts((cur) => cur.filter((d) => d.id !== id));
  };

  const addPhotos = useCallback((files: File[]) => {
    setPhotoErr('');
    setPhotos((p) => {
      const room = MAX_PHOTOS - p.length;
      const bad = files.map(checkImage).find(Boolean);
      if (bad) setPhotoErr(bad);
      const next = files
        .filter((f) => !checkImage(f))
        .slice(0, room)
        .map((f, i) => {
          const src = URL.createObjectURL(f);
          photoUrls.current.push(src);
          return { id: Date.now() + i, src, alt: f.name, file: f };
        });
      if (files.length > room) setPhotoErr(`AI nhận tối đa ${MAX_PHOTOS} ảnh mỗi lần.`);
      return [...p, ...next];
    });
  }, []);

  /* ---------- Bước 1: tải ảnh, tạo job (nhận job_id ngay) rồi poll ---------- */
  const startAnalysis = async () => {
    setAiError('');
    setUploading(true);
    try {
      const uploaded = keys.length ? keys : await Promise.all(photos.map((p) => uploadImage(p.file)));
      setKeys(uploaded);
      const id = await startJob(uploaded);
      jobId.current = id;
      setStep(1);
      setJob(null);
      setResult(null);
      getQuota().then(setQuota);
      void saveDraft(1, { job: id, keys: uploaded });
    } catch (e) {
      // Hết lượt, AI lỗi hoặc tải ảnh lỗi: không chặn người bán, vẫn đăng thủ công được
      setAiError(errorMessage(e));
      if (e instanceof ApiError && (e.status === 429 || e.status === 503)) getQuota().then(setQuota);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (step !== 1 || manual || !jobId.current) return;
    let stop = false;
    const tick = async () => {
      try {
        const j = await getJob(jobId.current!);
        if (stop) return;
        setJob(j);
        if (j.status === 'SUCCEEDED' || j.status === 'FAILED') return;
      } catch (e) {
        if (stop) return;
        setAiError(errorMessage(e));
        return;
      }
      setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [step, manual]);

  /* Khi AI xong lần đầu: điền sẵn các trường bằng gợi ý (vẫn là đề xuất, người bán sửa được) */
  useEffect(() => {
    const r = job?.result;
    if (job?.status === 'SUCCEEDED' && r && !result) {
      setResult(r);
      setTitle(r.titles?.[0] ?? '');
      setDesc(r.descriptions?.[0] ?? '');
      setTags(r.hashtags?.[0] ?? '');
      setPrice(r.price_optimal ?? 0);
      setPick('optimal');
      if (r.product?.category && categories.some((c) => c.value === r.product!.category)) setCategory(r.product.category);
    }
  }, [job, result, categories]);

  const aiDone = job?.status === 'SUCCEEDED';
  const aiFailed = job?.status === 'FAILED';
  const customPrice = !!result && price !== result.price_quick && price !== result.price_optimal;
  const usingAI = !manual && !!result;
  const outOfQuota = quota !== null && quota.remaining <= 0;

  const goManual = () => {
    setManual(true);
    setResult(null);
    setAiError('');
    setStep(2);
  };

  const regenContent = (field: 'titles' | 'descriptions' | 'hashtags') => async (n: number) => {
    if (!result?.product) return null; // chưa có thông tin sản phẩm thì xoay vòng bản đã có
    const r = await regenerate(result.product, result.price_optimal, n);
    return r[field]?.[0] ?? null;
  };

  const regenPrice = async () => {
    if (!keys.length) return;
    setPriceRegen(true);
    setAiError('');
    try {
      // Tính lại giá theo tên bạn đang đặt: trừ 1 lượt hạn mức như một job mới
      const id = await startJob(keys, { hint: title, category, condition: cond });
      for (let i = 0; i < 60; i++) {
        const j = await getJob(id);
        if (j.status === 'SUCCEEDED' && j.result) {
          setResult((r) => (r ? { ...r, price_quick: j.result!.price_quick, price_optimal: j.result!.price_optimal, confidence: j.result!.confidence, basis: j.result!.basis, sources: j.result!.sources } : j.result!));
          setPrice(j.result.price_optimal ?? price);
          setPick('optimal');
          break;
        }
        if (j.status === 'FAILED') throw new ApiError(502, 'ai_failed', j.error || 'AI chưa tính lại được giá. Bạn tự nhập giá hoặc thử lại sau.');
        await new Promise((r) => setTimeout(r, 1000));
      }
      getQuota().then(setQuota);
    } catch (e) {
      setAiError(errorMessage(e));
    } finally {
      setPriceRegen(false);
    }
  };

  const publish = async () => {
    setPublishing(true);
    setPublishErr('');
    try {
      const tagList = tags.split(/\s+/).filter((t) => t.startsWith('#')).slice(0, 10);
      const l = unwrap(
        await api.POST('/listings', {
          body: {
            title: title.trim(),
            description: desc.trim(),
            price,
            condition: cond as 'Tốt',
            location: location.trim(),
            category,
            hashtags: tagList,
            ai_generated: usingAI,
            job_id: usingAI ? (jobId.current ?? undefined) : undefined,
            image_keys: keys,
            confirmed: true,
          },
        }),
      );
      if (draftId) await api.DELETE('/drafts/{id}', { params: { path: { id: draftId } } }).catch(() => {});
      setDone(l.id);
    } catch (e) {
      setPublishErr(errorMessage(e));
    } finally {
      setPublishing(false);
    }
  };

  if (done) {
    return (
      <div className="sell-done">
        <span className="done-icon">
          <Icon name="circle-check" size={40} />
        </span>
        <h2>Đã đăng tin!</h2>
        <p className="muted">Tin của bạn đã hiển thị ngay. Bạn có thể sửa, ẩn hoặc gỡ tin bất kỳ lúc nào trong “Tin của tôi”.</p>
        <div className="stack stack--sm done-actions">
          <Button block as={Link} href={`/listing/${done}`}>
            Xem tin vừa đăng
          </Button>
          <Button block variant="secondary" as={Link} href="/my/listings">
            Tin của tôi
          </Button>
        </div>
      </div>
    );
  }

  const next = (n: number) => {
    setStep(n);
    void saveDraft(n);
  };
  const footer =
    step === 0
      ? { onNext: startAnalysis, nextLabel: uploading ? 'Đang tải ảnh…' : 'Phân tích bằng AI', nextDisabled: photos.length === 0 || uploading || outOfQuota }
      : step === 1
        ? { onNext: () => next(2), nextLabel: aiDone ? 'Xem gợi ý' : aiFailed ? 'AI gặp lỗi' : 'AI đang phân tích…', nextDisabled: !aiDone }
        : step === 2
          ? { onNext: () => next(3), nextLabel: 'Tiếp tục', nextDisabled: title.trim().length < 5 || !price }
          : { hideFooter: true };

  return (
    <ListingWizard current={step} onBack={() => setStep(step - 1)} onClose={() => router.push('/')} {...footer}>
      {step === 0 && (
        <>
          {drafts.length > 0 && (
            <Card className="stack stack--xs" role="region" aria-label="Bản nháp chưa đăng">
              <strong>Bạn có bản nháp chưa đăng</strong>
              {drafts.slice(0, 3).map((d) => (
                <div key={d.id} className="row row--wrap">
                  <span className="small grow">{String((d.form as Record<string, unknown> | undefined)?.title || 'Bản nháp chưa đặt tên')}</span>
                  <Button size="sm" onClick={() => void resume(d)}>
                    Tiếp tục
                  </Button>
                  <Button size="sm" variant="quiet" onClick={() => void discard(d.id!)}>
                    Xóa
                  </Button>
                </div>
              ))}
            </Card>
          )}
          <div>
            <h2 className="step-title">Thêm ảnh sản phẩm</h2>
            <p className="muted small">AI sẽ nhận diện, đề xuất giá và soạn nội dung. Bạn luôn có thể sửa lại. Tối đa {MAX_PHOTOS} ảnh JPG, PNG, WebP, mỗi ảnh 5 MB.</p>
          </div>
          {quota && (
            <p className={'small ' + (outOfQuota ? 'field-error' : 'muted')} role="status">
              {outOfQuota
                ? 'Bạn đã dùng hết lượt gợi ý AI hôm nay. Bạn vẫn đăng tin thủ công được.'
                : `Hôm nay bạn còn ${quota.remaining}/${quota.limit} lượt gợi ý AI.`}
            </p>
          )}
          <PhotoUploader
            photos={photos}
            max={MAX_PHOTOS}
            onAdd={addPhotos}
            onRemove={(id: number) => {
              setPhotos((p) => p.filter((x) => x.id !== id));
              setKeys([]); // bộ ảnh đổi thì phải tải lại
            }}
          />
          {photoErr && (
            <p className="field-error" role="alert">
              {photoErr}
            </p>
          )}
          {aiError && (
            <p className="field-error" role="alert">
              {aiError}
            </p>
          )}
          <button type="button" className="link-btn" onClick={goManual}>
            Tự nhập thông tin, không dùng AI
          </button>
        </>
      )}

      {step === 1 && (
        <>
          <div className="row">
            {photos.slice(0, 4).map((p) => (
              <div key={p.id} className="masm-thumb" style={{ width: 56 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt="" />
              </div>
            ))}
          </div>
          <AiProgress steps={(job?.steps ?? []).map((s) => ({ label: s.label ?? '', status: s.status ?? 'pending', detail: s.detail }))} onCancel={goManual} />
          {(aiFailed || aiError) && (
            <div className="stack stack--xs" role="alert">
              <p className="field-error">{aiError || job?.error || 'AI gặp lỗi khi phân tích. Lượt gợi ý đã được hoàn lại nếu lỗi do hệ thống.'}</p>
              <Button variant="secondary" className="self-start" onClick={goManual}>
                Nhập thông tin thủ công
              </Button>
            </div>
          )}
          <p className="muted small">Bạn có thể đóng trang này: tiến độ được lưu trong bản nháp và bạn quay lại để tiếp tục.</p>
        </>
      )}

      {step === 2 && (
        <>
          {usingAI && result ? (
            <AiField label="Tiêu đề" value={title} onChange={setTitle} variants={result.titles ?? []} onRegenerate={regenContent('titles')} />
          ) : (
            <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ví dụ: Xe đạp Asama 26 inch, còn mới 90%" hint="Từ 5 đến 120 ký tự." />
          )}
          <div className="form-2">
            <Select label="Danh mục" options={categories.map((c) => ({ value: c.value, label: c.label }))} value={category} onChange={(e) => setCategory(e.target.value)} />
            <Select label="Tình trạng" options={CONDITIONS} value={cond} onChange={(e) => setCond(e.target.value)} />
          </div>
          <Input label="Khu vực" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ví dụ: Q.3, TP.HCM" />

          {usingAI && result && (
            <AiPriceRange
              quick={result.price_quick ?? 0}
              optimal={result.price_optimal ?? 0}
              confidence={result.confidence ?? 0}
              basis={result.basis ?? ''}
              sources={(result.sources ?? []).map((s) => ({ source: s.source, title: s.title, price: s.price, condition: s.condition }))}
              maxSources={3}
              selected={customPrice ? undefined : pick}
              onSelect={(w: 'quick' | 'optimal') => {
                setPick(w);
                setPrice((w === 'quick' ? result.price_quick : result.price_optimal) ?? 0);
              }}
              regenerating={priceRegen}
              onRegenerate={regenPrice}
              onEdit={() => document.getElementById('sell-price')?.focus()}
            />
          )}
          {aiError && step === 2 && (
            <p className="field-error" role="alert">
              {aiError}
            </p>
          )}
          <Input
            id="sell-price"
            label="Giá bán của bạn"
            suffix="₫"
            inputMode="numeric"
            value={fmtNum(price)}
            onChange={(e) => setPrice(+e.target.value.replace(/\D/g, ''))}
            hint={usingAI ? (customPrice ? 'Bạn đã tự đặt giá.' : 'Đã điền theo gợi ý AI, bạn có thể sửa.') : 'Nhập giá bạn muốn bán.'}
          />

          {usingAI && result ? (
            <>
              <AiField label="Mô tả" value={desc} onChange={setDesc} variants={result.descriptions ?? []} multiline onRegenerate={regenContent('descriptions')} />
              <AiField label="Hashtag" value={tags} onChange={setTags} variants={result.hashtags ?? []} onRegenerate={regenContent('hashtags')} />
            </>
          ) : (
            <>
              <Input label="Mô tả" value={desc} onChange={(e) => setDesc(e.target.value)} multiline rows={4} placeholder="Tình trạng, thời gian sử dụng, phụ kiện đi kèm…" />
              <Input label="Hashtag" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="#xedap #asama" />
            </>
          )}
          {result?.warnings?.map((w) => (
            <p key={w} className="muted small" role="status">
              {w}
            </p>
          ))}
          <p className="muted small">AI chỉ đề xuất. Bạn là người quyết định giá bán cuối cùng.</p>
        </>
      )}

      {step === 3 && (
        <>
          <h2 className="step-title">Xác nhận đăng tin</h2>
          <PublishConfirm confirmed={ok} onConfirmedChange={setOk} publishing={publishing} onPublish={publish}>
            <Card className="row row--top">
              <div className="masm-thumb" style={{ width: 80, flex: 'none' }}>
                {photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photos[0].src} alt="" />
                ) : (
                  <Icon name="image" size={28} />
                )}
              </div>
              <div className="stack stack--xs minw0">
                <div className="card-title">{title}</div>
                <Price value={price} tone="primary" />
                <div className="row row--wrap">
                  <Badge size="sm">{cond}</Badge>
                  {location && <Badge size="sm">{location}</Badge>}
                  {usingAI && !customPrice && <AiBadge size="sm">Giá AI</AiBadge>}
                </div>
              </div>
            </Card>
            <Card className="small">
              {desc || 'Chưa có mô tả.'}
              <div className="tags">{tags}</div>
            </Card>
            <p className="muted small">Tin hiển thị ngay sau khi bạn bấm Đăng. Giá {vnd(price)} do bạn quyết định.</p>
            {publishErr && (
              <p className="field-error" role="alert">
                {publishErr}
              </p>
            )}
            <Button variant="ghost" icon="pencil" size="sm" className="self-start" onClick={() => setStep(2)}>
              Quay lại chỉnh sửa
            </Button>
          </PublishConfirm>
        </>
      )}
    </ListingWizard>
  );
}
