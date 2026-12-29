'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */

import { IconX } from '@/shared/components/ui-icons';

import { AssetUploadWizardStep1 } from './AssetUploadWizardStep1';
import { AssetUploadWizardStep2 } from './AssetUploadWizardStep2';
import { useAssetUploadWizardActions } from './useAssetUploadWizardActions';
import { useAssetUploadWizardState } from './useAssetUploadWizardState';

import { Button } from '@sunset/ui';

type AssetUploadWizardPanelProps = Readonly<{ model: ReturnType<typeof useAssetUploadWizardState> & ReturnType<typeof useAssetUploadWizardActions> }>;

export function AssetUploadWizardPanel({ model }: AssetUploadWizardPanelProps) {
  const { step, errorMsg, busy, onClose } = model;
  return (
    <div className="flex max-h-[min(85vh,46rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="asset-upload-title" className="text-base font-semibold text-slate-900">
              자산 업로드
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {step === 1 ? '1단계: 파일 선택' : '2단계: 메타데이터 입력 후 업로드'}
            </p>
          </div>
          <Button variant="outline" size="sm" className="rounded-lg" onClick={onClose} disabled={busy}>
            <IconX className="mr-1 h-4 w-4" aria-hidden />
            닫기
          </Button>
        </div>

        {errorMsg ? <p className="mt-3 text-sm text-red-600">{errorMsg}</p> : null}

        <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden">
          {step === 1 ? <AssetUploadWizardStep1 model={model} /> : <AssetUploadWizardStep2 model={model} />}
        </div>
      </div>
  );
}
