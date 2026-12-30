'use client';

/**
 * 상세 패널의 「버전」탭 UI. 버전 목록·미리보기(공유 패널)·다운로드·새 버전 업로드·현재 버전 전환.
 * 이미지 미리보기는 `AssetDetailsPanel` 오른쪽 패널과 `previewFocusVersionNo`로 연동한다.
 */
import { useMemo, useState } from 'react';

import { useAssetVersions } from '@/features/assets/asset/hooks/useAssetVersions';
import { formatBytes } from '@/features/assets/asset/lib/constants/asset-upload-policy';
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import {
  type AssetVersionItem,
  completeAssetVersionUpload,
  createAssetVersionUploadUrl,
  getAssetVersionDetail,
  getDownloadUrl,
  makeAssetVersionCurrent,
} from '@/features/assets/asset/services/assets';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconDownload, IconEye, IconPlus } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { triggerDownloadFromUrl } from '@/shared/lib/export-download';

import { Button } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

type AssetVersionPanelSectionProps = Readonly<{
  assetId: number;
  assetLabel: string;
  /** 현재 자산이 이미지일 때만 오른쪽 미리보기 패널이 있으므로 그때만 버튼 표시 */
  canUseSharedImagePreview: boolean;
  previewFocusVersionNo: number | null;
  onFocusVersionPreview: (versionNo: number) => void;
}>;

async function loadImageSizeFromFile(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.toLowerCase().startsWith('image/') || file.type.toLowerCase().includes('svg')) {
    return null;
  }
  const objUrl = URL.createObjectURL(file);
  try {
    const size = await new Promise<{ width: number; height: number } | null>((resolve) => {
      const img = new globalThis.Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve(null);
      img.src = objUrl;
    });
    if (!size) return null;
    if (!Number.isFinite(size.width) || !Number.isFinite(size.height)) return null;
    if (size.width <= 0 || size.height <= 0) return null;
    return size;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/** 세부 정보 패널 「버전」탭 본문. */
export function AssetVersionPanelSection({
  assetId,
  assetLabel,
  canUseSharedImagePreview,
  previewFocusVersionNo,
  onFocusVersionPreview,
}: AssetVersionPanelSectionProps) {
  const { session } = useRbacSession();
  const { push } = useToast();
  const qc = useQueryClient();

  const canRead = canPermission(session, 'ASSET_VERSION', 'READ');
  const canCreate = canPermission(session, 'ASSET_VERSION', 'CREATE');
  const canUpdate = canPermission(session, 'ASSET_VERSION', 'UPDATE');

  const [uploadBusy, setUploadBusy] = useState(false);
  const [saveWebpOnVersionUpload, setSaveWebpOnVersionUpload] = useState(false);

  const versionsQuery = useAssetVersions(assetId);
  const versions = versionsQuery.data ?? [];

  const onDownloadVersion = async (v: AssetVersionItem) => {
    try {
      const detail = await getAssetVersionDetail(assetId, v.versionNo);
      const url = await getDownloadUrl(detail.fileKey);
      if (!url) throw new Error('다운로드 URL을 생성할 수 없습니다.');
      triggerDownloadFromUrl(url, detail.originalName);
    } catch (e) {
      push({ title: '다운로드에 실패했습니다.', description: e instanceof Error ? e.message : undefined, variant: 'destructive' });
    }
  };

  const onMakeCurrent = async (versionNo: number) => {
    const ok = await confirmAction(`자산을 v${versionNo} 기준으로 현재 버전으로 전환하시겠습니까?`);
    if (!ok) return;
    try {
      await makeAssetVersionCurrent({ assetId, versionNo, comment: `make-current v${versionNo}` });
      push({ title: '버전 전환 요청이 완료되었습니다.', variant: 'success' });
      qc.invalidateQueries({ queryKey: assetsKeys.versions(assetId) });
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
    } catch (e) {
      push({ title: '버전 전환에 실패했습니다.', description: e instanceof Error ? e.message : undefined, variant: 'destructive' });
    }
  };

  const onUploadNewVersion = async () => {
    if (!canCreate) {
      push({ title: '권한이 없습니다.', variant: 'warning' });
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '*/*';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      setUploadBusy(true);
      try {
        const issued = await createAssetVersionUploadUrl({
          assetId,
          filename: f.name,
          contentType: f.type || 'application/octet-stream',
          fileSize: f.size,
          comment: 'upload',
        });

        const putRes = await fetch(issued.uploadUrl, {
          method: 'PUT',
          headers: { 'content-type': f.type || 'application/octet-stream' },
          body: f,
        });
        if (!putRes.ok) throw new Error(`업로드 실패 (${putRes.status})`);

        const mime = f.type || 'application/octet-stream';
        const wantWebp =
          saveWebpOnVersionUpload &&
          mime.toLowerCase().startsWith('image/') &&
          !mime.toLowerCase().includes('svg');

        const size = await loadImageSizeFromFile(f);

        await completeAssetVersionUpload({
          assetId,
          versionNo: issued.versionNo,
          fileKey: issued.fileKey,
          originalName: f.name,
          mimeType: mime,
          fileSize: f.size,
          width: size?.width ?? null,
          height: size?.height ?? null,
          comment: 'upload complete',
          saveWebpDerivative: wantWebp,
        });

        push({ title: '새 버전이 등록되었습니다.', variant: 'success' });
        qc.invalidateQueries({ queryKey: assetsKeys.versions(assetId) });
        qc.invalidateQueries({ queryKey: assetsKeys.root() });
      } catch (e) {
        push({ title: '새 버전 업로드에 실패했습니다.', description: e instanceof Error ? e.message : undefined, variant: 'destructive' });
      } finally {
        setUploadBusy(false);
      }
    };
    input.click();
  };

  const subtitle = useMemo(() => `${assetId} · ${assetLabel}`, [assetId, assetLabel]);

  if (!canRead) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-700">
        버전 관리 권한이 없습니다.
      </div>
    );
  }

  const versionListBody = (() => {
    if (versionsQuery.isLoading) {
      return <div className="text-sm text-slate-600">불러오는 중…</div>;
    }
    if (versions.length === 0) {
      return (
        <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-4 text-sm text-slate-600">
          버전 정보가 없습니다. (신규 업로드로 v2부터 생성됩니다)
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {versions.map((v) => {
          const canPreviewThis =
            canUseSharedImagePreview && (v.mimeType ?? '').toLowerCase().startsWith('image/');
          const isPreviewing = previewFocusVersionNo === v.versionNo;
          return (
            <div key={v.versionNo} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">v{v.versionNo}</p>
                  <p className="mt-1 truncate text-xs text-slate-600" title={v.originalName}>{v.originalName}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {formatBytes(v.fileSize)} · {v.mimeType}
                    {v.comment ? ` · ${v.comment}` : ''}
                  </p>
                </div>
                <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
                  {canPreviewThis ? (
                    <Button
                      size="sm"
                      variant={isPreviewing ? 'default' : 'outline'}
                      className="rounded-lg"
                      title="오른쪽 미리보기 패널에 표시"
                      onClick={() => onFocusVersionPreview(v.versionNo)}
                    >
                      <IconEye className="mr-1 h-4 w-4" aria-hidden />
                      미리보기
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" className="rounded-lg" onClick={() => void onDownloadVersion(v)}>
                    <IconDownload className="mr-1 h-4 w-4" aria-hidden />
                    다운로드
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    disabled={!canUpdate}
                    title={canUpdate ? undefined : '전환 권한이 없습니다.'}
                    onClick={() => void onMakeCurrent(v.versionNo)}
                  >
                    <IconCheck className="mr-1 h-4 w-4" aria-hidden />
                    현재로 전환
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  })();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-800">버전 히스토리</p>
          <p className="mt-1 truncate text-[11px] text-slate-500" title={subtitle}>{subtitle}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex max-w-[14rem] items-start gap-2 text-right text-[11px] text-slate-600">
            <input
              id="asset-version-save-webp-checkbox"
              type="checkbox"
              className="mt-0.5"
              checked={saveWebpOnVersionUpload}
              disabled={uploadBusy || !canCreate}
              onChange={(e) => setSaveWebpOnVersionUpload(e.target.checked)}
            />
            <label htmlFor="asset-version-save-webp-checkbox" className="cursor-pointer">
              <strong className="font-medium">최적화 이미지 생성</strong>
            </label>
          </div>
          <Button size="sm" className="rounded-lg" disabled={!canCreate || uploadBusy} onClick={() => void onUploadNewVersion()}>
            <IconPlus className="mr-1 h-4 w-4" aria-hidden />
            {uploadBusy ? '업로드 중…' : '새 버전 업로드'}
          </Button>
        </div>
      </div>

      {versionListBody}
    </div>
  );
}
