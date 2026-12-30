'use client';

/**
 * 자산 **상세·메타데이터 편집** 슬라이드/패널.
 *
 * - 탭: 기본/고급/태그/버전 — 스키마는 MIME별 `useAssetMetadataSchema`로 결정된다.
 * - 저장은 `useUpdateAsset`(PATCH). 권한·토스트는 RBAC·Toast 규칙 따름.
 * - `AssetVersionPanelSection`은 버전 탭 본문(같은 feature).
 */
import { useState } from 'react';

import { resizeAssetDerivative } from '@/features/assets/asset/services/assets';
import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconChevronDown, IconChevronUp, IconSave } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, Input, Select } from '@sunset/ui';

export function AssetResizeDerivativeSection({
  asset,
  canResize,
  onSuccess,
}: Readonly<{
  asset: AssetResponse;
  canResize: boolean;
  onSuccess?: () => void | Promise<void>;
}>) {
  const { push } = useToast();
  const [targetWidthPx, setTargetWidthPx] = useState('');
  const [outputFormat, setOutputFormat] = useState<'original' | 'webp'>('original');
  const [pending, setPending] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const mimeLower = (asset.mimeType ?? '').toLowerCase();
  const isRasterImage = mimeLower.startsWith('image/') && !mimeLower.includes('svg');

  if (!canResize || !isRasterImage) {
    return null;
  }

  const naturalW = asset.width;
  /** 원본 가로 1px 이하면 더 작은 정수 가로가 없어 리사이즈 불가 */
  if (naturalW != null && naturalW > 0 && naturalW <= 1) {
    return null;
  }

  const maxInputWidth =
    naturalW != null && naturalW > 1 ? Math.min(8192, naturalW - 1) : 8192;

  const parsedTargetW = Number.parseInt(targetWidthPx.trim(), 10);
  const widthInRange =
    Number.isFinite(parsedTargetW) && parsedTargetW >= 1 && parsedTargetW <= 8192;
  const belowOriginalWhenKnown =
    naturalW == null || naturalW <= 0 || parsedTargetW < naturalW;
  const widthValidForSubmit = widthInRange && belowOriginalWhenKnown;
  const showBelowOriginalHint =
    naturalW != null &&
    naturalW > 1 &&
    widthInRange &&
    !belowOriginalWhenKnown;

  const handleSubmit = () => {
    void (async () => {
      const n = Number.parseInt(targetWidthPx.trim(), 10);
      if (!Number.isFinite(n) || n < 1 || n > 8192) {
        push({ title: '가로 폭은 1~8192 사이 정수로 입력하세요.', variant: 'destructive' });
        return;
      }
      if (naturalW != null && naturalW > 0 && n >= naturalW) {
        push({
          title: '가로는 원본 가로보다 작은 정수여야 합니다.',
          variant: 'destructive',
        });
        return;
      }
      const fmtLabel = outputFormat === 'webp' ? '최적화' : '원본 포멧';
      const confirmBody = `리사이징을 저장합니다.\n가로 ${n}px, ${fmtLabel}`;
      const ok = await confirmAction(confirmBody);
      if (!ok) return;
      setPending(true);
      try {
        await resizeAssetDerivative(asset.id, { targetWidthPx: n, outputFormat });
        push({ title: '리사이징이 저장되었습니다.', variant: 'success' });
        setTargetWidthPx('');
        await onSuccess?.();
      } catch (e) {
        push({
          title: '리사이즈 저장에 실패했습니다.',
          description: e instanceof Error ? e.message : undefined,
          variant: 'destructive',
        });
      } finally {
        setPending(false);
      }
    })();
  };

  return (
    <div className="shrink-0 border-b border-slate-100 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          aria-expanded={panelOpen}
          aria-controls={`asset-resize-${asset.id}`}
          onClick={() => setPanelOpen((v) => !v)}
        >
          리사이징
          {panelOpen ? (
            <IconChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <IconChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>
      </div>

      {panelOpen ? (
        <div
          id={`asset-resize-${asset.id}`}
          className="mt-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="block min-w-[8rem] flex-1">
              <span className="block text-xs font-medium text-slate-600">가로(px)</span>
            <Input
                type="number"
                min={1}
                max={maxInputWidth}
                inputMode="numeric"
                className="mt-0.5 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={targetWidthPx}
                disabled={pending}
                onChange={(e) => setTargetWidthPx(e.target.value)}
                placeholder={`예: ${maxInputWidth}px 이하`}
              />
              {showBelowOriginalHint ? (
                <p className="mt-1 text-xs text-amber-800">
                  원본 가로({naturalW}px)보다 작은 값만 저장할 수 있습니다.
                </p>
              ) : null}
            </label>
            <label className="block sm:w-[9rem]">
              <span className="block text-xs font-medium text-slate-600">저장 형식</span>
              <Select
                className="mt-0.5 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={outputFormat}
                disabled={pending}
                onChange={(e) => setOutputFormat(e.target.value as 'original' | 'webp')}
              >
                <option value="original">원본 포멧</option>
                <option value="webp">최적화</option>
              </Select>
            </label>
            <Button
              type="button"
              size="sm"
              className="rounded-lg sm:shrink-0"
              disabled={pending || targetWidthPx.trim().length === 0 || !widthValidForSubmit}
              onClick={handleSubmit}
            >
              <IconSave className="mr-1 h-4 w-4" aria-hidden />
              {pending ? '저장 중…' : '저장'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
