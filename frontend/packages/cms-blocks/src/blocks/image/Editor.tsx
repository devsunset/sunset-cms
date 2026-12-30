

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderSearch, Image as ImageIcon, Monitor, Smartphone, Trash2 } from 'lucide-react';

import { studioAuthorOriginalUrl } from '../../shared/author-asset-urls';
import { ClearableBlockTextarea, ClearableBlockTextInput } from '../../shared/ClearableFields';
import { FieldErrorText, RequiredMark } from '../../shared/Required';
import { useStudioImageAssetPicker } from '../../StudioImageAssetPickerContext';
import type { BlockEditorProps, ImageBlockData } from '../../types';

import { Button, cn } from '@sunset/ui';

type AssetApiResponse = Readonly<{
  id: number;
  mimeType: string;
  fileKey: string;
  altText: string;
}>;

function lastSegmentOfFileKey(fileKey: string): string {
  const t = fileKey.replace(/\\/g, '/').trim();
  const i = t.lastIndexOf('/');
  return i >= 0 ? t.slice(i + 1) : t;
}

function extractStorageUuid(fileKey: string): string | null {
  const m = /[a-f0-9]{32}/i.exec(fileKey);
  if (m == null) {
    return null;
  }
  return m[0].toLowerCase();
}

function isImageMime(mime: string): boolean {
  return mime.trim().toLowerCase().startsWith('image/');
}

/** 동일 자산 ID에 대한 메타 GET 중복 방지(웹·모바일 열 동시, React Strict Mode 이중 effect 등). */
const assetRowSuccessCache = new Map<number, AssetApiResponse>();
const assetRowInflight = new Map<number, Promise<{ ok: true; row: AssetApiResponse } | { ok: false; status: number }>>();

async function fetchAssetRow(id: number): Promise<{ ok: true; row: AssetApiResponse } | { ok: false; status: number }> {
  const cached = assetRowSuccessCache.get(id);
  if (cached != null) {
    return { ok: true, row: cached };
  }
  const running = assetRowInflight.get(id);
  if (running != null) {
    return running;
  }
  const p = (async (): Promise<{ ok: true; row: AssetApiResponse } | { ok: false; status: number }> => {
    const res = await fetch(`/api/admin/assets/${id}`, { credentials: 'same-origin' });
    let parsed: unknown;
    try {
      parsed = await res.json();
    } catch {
      return { ok: false, status: res.status };
    }
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    if (typeof parsed !== 'object' || parsed === null || !('data' in parsed)) {
      return { ok: false, status: 500 };
    }
    const payload = (parsed as { data: unknown }).data;
    if (payload == null || typeof payload !== 'object') {
      return { ok: false, status: 500 };
    }
    const o = payload as Record<string, unknown>;
    const rid = o.id;
    const mimeType = o.mimeType;
    const fileKey = o.fileKey;
    const altRaw = o.altText;
    if (typeof rid !== 'number' || typeof mimeType !== 'string' || typeof fileKey !== 'string') {
      return { ok: false, status: 500 };
    }
    const row: AssetApiResponse = {
      id: rid,
      mimeType,
      fileKey,
      altText: typeof altRaw === 'string' ? altRaw : '',
    };
    assetRowSuccessCache.set(id, row);
    return { ok: true, row };
  })();
  assetRowInflight.set(id, p);
  try {
    return await p;
  } finally {
    assetRowInflight.delete(id);
  }
}

function pcPreviewUrl(webAssetId: number | null): string | null {
  if (webAssetId === null) {
    return null;
  }
  return studioAuthorOriginalUrl(webAssetId);
}

function mobilePreviewUrl(mobileAssetId: number | null): string | null {
  if (mobileAssetId === null) {
    return null;
  }
  return studioAuthorOriginalUrl(mobileAssetId);
}

function nextAltFromAsset(
  idChanged: boolean,
  currentField: string,
  assetAlt: string,
): string {
  const trimmedField = currentField.trim();
  const trimmedAsset = assetAlt.trim();
  if (idChanged) {
    return trimmedAsset;
  }
  if (trimmedField.length === 0) {
    return trimmedAsset;
  }
  return currentField;
}

type StudioImageAssetColumnProps = Readonly<{
  variant: 'web' | 'mobile';
  title: string;
  assetId: number | null;
  loading: boolean;
  error: string | null;
  showThumb: boolean;
  previewUrl: string | null;
  imagePicker: ReturnType<typeof useStudioImageAssetPicker> | null | undefined;
  onPick: () => void;
  /** 이미지 삭제: 자산·해당 열 alt·캡션까지 초기화 */
  onRemoveImage: () => void;
}>;

const IMAGE_COLUMN_THEME = {
  web: {
    shell:
      'border border-slate-200/90 bg-gradient-to-br from-slate-50/50 via-card to-card shadow-sm ring-2 ring-slate-100/90',
    chip: 'bg-slate-200 text-slate-950 ring-1 ring-slate-300/90',
    iconWrap: 'bg-slate-100 text-slate-800 ring-1 ring-slate-300/80',
  },
  mobile: {
    shell:
      'border border-amber-300/90 bg-gradient-to-br from-amber-100/50 via-card to-amber-50/40 shadow-sm ring-2 ring-amber-300/70',
    chip: 'bg-amber-300 text-amber-950 ring-1 ring-amber-400/90',
    iconWrap: 'bg-amber-200 text-amber-900 ring-1 ring-amber-400/80',
  },
} as const;

/** 고정 정사각형 썸네일(스크린샷의 비율감). 원본 크기와 무관하게 프레임만 유지, 이미지는 object-contain. */
function ImageAssetThumbnailSlot({
  variant,
  loading,
  showThumb,
  previewUrl,
}: Readonly<{
  variant: 'web' | 'mobile';
  loading: boolean;
  showThumb: boolean;
  previewUrl: string | null;
}>) {
  const isWeb = variant === 'web';
  const hasImage = !loading && showThumb && previewUrl != null;

  const frameClass = (() => {
    if (hasImage) {
      /** 어두운 배경은 이미지 본문의 검은색과 혼동되므로 밝은 캔버스 톤 사용(투명 PNG도 프레임과 구분). */
      return isWeb
        ? 'border border-solid border-slate-200 bg-slate-100'
        : 'border border-solid border-amber-200/90 bg-amber-50/90';
    }
    if (isWeb) {
      return 'border-2 border-dashed border-slate-400/90 bg-slate-50/60 ring-1 ring-slate-200/70';
    }
    return 'border-2 border-dashed border-amber-400/90 bg-amber-50/60 ring-1 ring-amber-300/70';
  })();

  return (
    <div
      className={cn(
        'relative box-border flex-none overflow-hidden rounded-xl',
        'size-52 max-h-52 max-w-52 min-h-52 min-w-52',
        frameClass,
      )}
      aria-label={isWeb ? '웹 이미지 미리보기' : '모바일 이미지 미리보기'}
    >
      {loading ? (
        <div
          className={cn(
            'absolute inset-0 z-[1] flex items-center justify-center px-2 text-center text-[11px] font-medium',
            isWeb ? 'bg-slate-50/95 text-slate-950' : 'bg-amber-50/95 text-amber-950',
          )}
        >
          확인 중…
        </div>
      ) : null}
      {hasImage ? (
        <div
          className={cn(
            'absolute inset-0 flex min-h-0 min-w-0 items-center justify-center p-1.5',
            isWeb ? 'bg-slate-100' : 'bg-amber-50/90',
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt=""
            className="max-h-full max-w-full object-contain"
            decoding="async"
          />
        </div>
      ) : null}
      {loading || hasImage ? null : (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <ImageIcon
            className={cn('h-11 w-11 shrink-0', isWeb ? 'text-slate-500/65' : 'text-amber-600/70')}
            strokeWidth={1.25}
            aria-hidden
          />
        </div>
      )}
    </div>
  );
}

function StudioImageAssetColumn({
  variant,
  title,
  assetId,
  loading,
  error,
  showThumb,
  previewUrl,
  imagePicker,
  onPick,
  onRemoveImage,
}: StudioImageAssetColumnProps) {
  const pickerAvailable = imagePicker != null;
  const isWeb = variant === 'web';
  const theme = isWeb ? IMAGE_COLUMN_THEME.web : IMAGE_COLUMN_THEME.mobile;
  const Icon = isWeb ? Monitor : Smartphone;
  const chipText = isWeb ? 'WEB' : 'MOBILE';

  return (
    <section className={cn('min-w-0 rounded-xl', theme.shell)}>
      <div className="p-4">
        <div className="flex min-w-0 flex-col gap-3">
          {/*
           * flex row는 좁은 2열 그리드 안에서 flex-1 vs shrink-0 싸움으로 썸네일 열이 0에 가깝게 눌릴 수 있음.
           * grid로 1fr + 고정 13rem(→14rem) 열을 분리해 썸네일 박스 너비를 항상 확보.
           */}
          <div className="grid min-w-0 grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_13rem] sm:gap-x-4">
            <div className="flex min-w-0 items-start gap-3">
              <span
                className={cn(
                  'mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                  theme.iconWrap,
                )}
                aria-hidden
              >
                <Icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <div className="flex min-w-0 flex-col gap-2">
                <div className="min-w-0">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest',
                      theme.chip,
                    )}
                  >
                    {chipText}
                  </span>
                  <h3 className="mt-1 text-sm font-semibold leading-tight text-slate-900">{title}</h3>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                    {isWeb ? '데스크톱·넓은 화면에 표시할 이미지입니다.' : '모바일·좁은 화면에 표시할 이미지입니다.'}
                  </p>
                </div>
                <div className="relative z-10 flex min-w-0 flex-wrap items-center gap-2">
                  {pickerAvailable ? (
                    <>
                      {assetId === null ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          className={cn(
                            'gap-2 text-xs font-semibold',
                            isWeb
                              ? 'bg-foreground text-background hover:opacity-90'
                              : '!bg-amber-600 !text-white hover:!bg-amber-700',
                          )}
                          onClick={onPick}
                        >
                          <FolderSearch className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                          이미지 찾기
                        </Button>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="gap-2 text-xs font-semibold"
                            onClick={onPick}
                          >
                            <FolderSearch className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                            이미지 변경
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn(
                              'gap-2 text-xs font-semibold',
                              isWeb
                                ? '!border-red-300 !text-red-800 hover:!bg-red-50'
                                : '!border-amber-400 !text-amber-950 hover:!bg-amber-50/90',
                            )}
                            onClick={onRemoveImage}
                          >
                            <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                            이미지 삭제
                          </Button>
                        </>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {assetId === null
                        ? '자산 선택은 편집 화면에서만 가능합니다.'
                        : '이미지 변경·삭제는 편집 화면에서만 가능합니다.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex w-full justify-center justify-self-center sm:justify-self-end">
              <ImageAssetThumbnailSlot
                variant={variant}
                loading={loading}
                showThumb={showThumb}
                previewUrl={previewUrl}
              />
            </div>
          </div>

          {loading ? <p className="text-xs text-slate-500 sm:hidden">확인 중…</p> : null}
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
        </div>
      </div>
    </section>
  );
}

export function ImageBlockEditor({ data, onChange }: BlockEditorProps<ImageBlockData>) {
  const imagePicker = useStudioImageAssetPicker();
  const [webError, setWebError] = useState<string | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);
  const [webLoading, setWebLoading] = useState(false);
  const [mobileLoading, setMobileLoading] = useState(false);
  const prevWebAssetIdRenderRef = useRef<number | null>(data.webAssetId);
  const prevMobileAssetIdRenderRef = useRef<number | null>(data.mobileAssetId);
  const dataRef = useRef(data);
  dataRef.current = data;

  const applyWebRow = useCallback(
    (result: { ok: true; row: AssetApiResponse } | { ok: false; status: number }, currentId: number, idChanged: boolean) => {
      if (!result.ok) {
        setWebLoading(false);
        setWebError(result.status === 404 ? '자산을 찾을 수 없습니다.' : '자산을 불러오지 못했습니다.');
        return;
      }
      if (!isImageMime(result.row.mimeType)) {
        setWebLoading(false);
        setWebError('이미지 MIME만 선택할 수 있습니다.');
        return;
      }
      setWebLoading(false);
      setWebError(null);
      const uuid = extractStorageUuid(result.row.fileKey);
      const latest = dataRef.current;
      if (latest.webAssetId !== currentId) {
        return;
      }
      const nextWebAlt = nextAltFromAsset(idChanged, latest.webAlt, result.row.altText);
      onChange({
        ...latest,
        webStorageUuid: uuid,
        webPublishResource: lastSegmentOfFileKey(result.row.fileKey),
        webAlt: nextWebAlt,
      });
    },
    [onChange],
  );

  const applyMobileRow = useCallback(
    (result: { ok: true; row: AssetApiResponse } | { ok: false; status: number }, currentId: number, idChanged: boolean) => {
      if (!result.ok) {
        setMobileLoading(false);
        setMobileError(result.status === 404 ? '자산을 찾을 수 없습니다.' : '자산을 불러오지 못했습니다.');
        return;
      }
      if (!isImageMime(result.row.mimeType)) {
        setMobileLoading(false);
        setMobileError('이미지 MIME만 선택할 수 있습니다.');
        return;
      }
      setMobileLoading(false);
      setMobileError(null);
      const uuid = extractStorageUuid(result.row.fileKey);
      const latest = dataRef.current;
      if (latest.mobileAssetId !== currentId) {
        return;
      }
      const nextMobileAlt = nextAltFromAsset(idChanged, latest.mobileAlt, result.row.altText);
      onChange({
        ...latest,
        mobileStorageUuid: uuid,
        mobilePublishResource: lastSegmentOfFileKey(result.row.fileKey),
        mobileAlt: nextMobileAlt,
      });
    },
    [onChange],
  );

  /** 부모 `onChange`가 매 렌더 새 참조일 수 있어 `apply*Row`가 바뀌고, effect deps에 넣으면 fetch·미리보기 URL 요청이 무한 반복된다. */
  const applyWebRowRef = useRef(applyWebRow);
  applyWebRowRef.current = applyWebRow;
  const applyMobileRowRef = useRef(applyMobileRow);
  applyMobileRowRef.current = applyMobileRow;

  useEffect(() => {
    let cancelled = false;
    const currentId = data.webAssetId;
    const prevId = prevWebAssetIdRenderRef.current;
    const idChanged = prevId !== currentId;
    prevWebAssetIdRenderRef.current = currentId;

    if (currentId == null) {
      setWebError(null);
      setWebLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const cachedWeb = assetRowSuccessCache.has(currentId);
    if (!cachedWeb) {
      setWebLoading(true);
    }
    setWebError(null);
    void fetchAssetRow(currentId).then((result) => {
      if (cancelled) {
        return;
      }
      applyWebRowRef.current(result, currentId, idChanged);
    });
    return () => {
      cancelled = true;
    };
  }, [data.webAssetId]);

  useEffect(() => {
    let cancelled = false;
    const currentId = data.mobileAssetId;
    const prevId = prevMobileAssetIdRenderRef.current;
    const idChanged = prevId !== currentId;
    prevMobileAssetIdRenderRef.current = currentId;

    if (currentId == null) {
      setMobileError(null);
      setMobileLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const cachedMobile = assetRowSuccessCache.has(currentId);
    if (!cachedMobile) {
      setMobileLoading(true);
    }
    setMobileError(null);
    void fetchAssetRow(currentId).then((result) => {
      if (cancelled) {
        return;
      }
      applyMobileRowRef.current(result, currentId, idChanged);
    });
    return () => {
      cancelled = true;
    };
  }, [data.mobileAssetId]);

  const webPreview = pcPreviewUrl(data.webAssetId);
  const mobilePreview = mobilePreviewUrl(data.mobileAssetId);
  /**
   * 썸네일은 자산 ID가 있으면 렌디션 URL로 항상 표시한다.
   * 메타 fetch 실패·MIME 오류 시에도 UI에 자산은 남아 있으므로, 그때 썸네일까지 숨기면 빈 칸만 보인다.
   * 오류 문구는 error prop으로 별도 표시.
   */
  const showWebThumb = data.webAssetId != null && webPreview != null;
  const showMobileThumb = data.mobileAssetId != null && mobilePreview != null;
  const isMissingAllAssets = data.webAssetId == null && data.mobileAssetId == null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
        <span>이미지</span>
        <RequiredMark>필수(웹/모바일 중 1개)</RequiredMark>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
        <StudioImageAssetColumn
          variant="web"
          title="웹용 자산"
          assetId={data.webAssetId}
          loading={webLoading}
          error={webError}
          showThumb={showWebThumb}
          previewUrl={webPreview}
          imagePicker={imagePicker}
          onPick={() => {
            void (async () => {
              if (imagePicker == null) {
                return;
              }
              const id = await imagePicker.pickImageAsset();
              if (id == null) {
                return;
              }
              onChange({
                ...dataRef.current,
                webAssetId: id,
                webStorageUuid: null,
                webPublishResource: null,
              });
              setWebError(null);
            })();
          }}
          onRemoveImage={() => {
            onChange({
              ...dataRef.current,
              webAssetId: null,
              webStorageUuid: null,
              webPublishResource: null,
              webAlt: '',
              webCaption: '',
            });
            setWebError(null);
          }}
        />
        <StudioImageAssetColumn
          variant="mobile"
          title="모바일용 자산"
          assetId={data.mobileAssetId}
          loading={mobileLoading}
          error={mobileError}
          showThumb={showMobileThumb}
          previewUrl={mobilePreview}
          imagePicker={imagePicker}
          onPick={() => {
            void (async () => {
              if (imagePicker == null) {
                return;
              }
              const id = await imagePicker.pickImageAsset();
              if (id == null) {
                return;
              }
              onChange({
                ...dataRef.current,
                mobileAssetId: id,
                mobileStorageUuid: null,
                mobilePublishResource: null,
              });
              setMobileError(null);
            })();
          }}
          onRemoveImage={() => {
            onChange({
              ...dataRef.current,
              mobileAssetId: null,
              mobileStorageUuid: null,
              mobilePublishResource: null,
              mobileAlt: '',
              mobileCaption: '',
            });
            setMobileError(null);
          }}
        />
      </div>
      {isMissingAllAssets ? <FieldErrorText>웹/모바일 이미지 중 최소 1개는 선택해야 합니다.</FieldErrorText> : null}

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <label className="block space-y-1 rounded-lg border border-slate-100/90 bg-slate-50/25 p-3 ring-1 ring-slate-100/60">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-900">WEB</span>
            <span>웹 대체 텍스트(alt)</span>
          </span>
          <ClearableBlockTextInput
            value={data.webAlt}
            onValueChange={(next) => {
              onChange({ ...data, webAlt: next });
            }}
            placeholder="스크린리더용 설명"
            clearLabel="웹 대체 텍스트 지우기"
            inputClassName="focus-visible:!ring-slate-400"
          />
        </label>
        <label className="block space-y-1 rounded-lg border border-amber-100/90 bg-amber-50/25 p-3 ring-1 ring-amber-100/60">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
              MOBILE
            </span>
            <span>모바일 대체 텍스트(alt)</span>
          </span>
          <ClearableBlockTextInput
            value={data.mobileAlt}
            onValueChange={(next) => {
              onChange({ ...data, mobileAlt: next });
            }}
            placeholder="스크린리더용 설명"
            clearLabel="모바일 대체 텍스트 지우기"
            inputClassName="focus-visible:!ring-amber-500"
          />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <label className="block space-y-1 rounded-lg border border-slate-100/90 bg-slate-50/25 p-3 ring-1 ring-slate-100/60">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-900">WEB</span>
            <span>웹 캡션(선택)</span>
          </span>
          <ClearableBlockTextarea
            value={data.webCaption}
            onValueChange={(next) => {
              onChange({ ...data, webCaption: next });
            }}
            placeholder="이미지 아래에 표시할 설명(웹)"
            clearLabel="웹 캡션 지우기"
            rows={2}
            textAreaClassName="focus-visible:!ring-slate-400"
          />
        </label>
        <label className="block space-y-1 rounded-lg border border-amber-100/90 bg-amber-50/25 p-3 ring-1 ring-amber-100/60">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
              MOBILE
            </span>
            <span>모바일 캡션(선택)</span>
          </span>
          <ClearableBlockTextarea
            value={data.mobileCaption}
            onValueChange={(next) => {
              onChange({ ...data, mobileCaption: next });
            }}
            placeholder="이미지 아래에 표시할 설명(모바일)"
            clearLabel="모바일 캡션 지우기"
            rows={2}
            textAreaClassName="focus-visible:!ring-amber-500"
          />
        </label>
      </div>
    </div>
  );
}
