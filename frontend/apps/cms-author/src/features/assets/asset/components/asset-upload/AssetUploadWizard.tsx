'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */
import Link from 'next/link';

import { ModalShell } from '@/shared/components/ModalShell';

import { AssetUploadWizardPanel } from './AssetUploadWizardPanel';
import { useAssetUploadWizardActions } from './useAssetUploadWizardActions';
import { type AssetUploadWizardProps,useAssetUploadWizardState } from './useAssetUploadWizardState';

export type { AssetUploadWizardProps };
export { GROUP_SELECTION_ALL } from './asset-upload-files';

export function AssetUploadWizard(props: AssetUploadWizardProps) {
  const state = useAssetUploadWizardState(props);
  const actions = useAssetUploadWizardActions(state);
  const model = { ...state, ...actions };
  const { isModal, open, onClose } = state;
  if (isModal && !open) return null;
  const panelBody = <AssetUploadWizardPanel model={model} />;
  if (!isModal) {
    return (
      <div className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">자산 등록</h2>
          <Link
            href="/admin/assets/list"
            className="text-sm font-medium text-foreground hover:underline"
          >
            목록으로
          </Link>
        </div>
        {panelBody}
      </div>
    );
  }
  return (
    <ModalShell
      open={open}
      ariaLabelledBy="asset-upload-title"
      onClose={onClose}
      innerClassName="w-[min(100vw-2rem,46rem)]"
    >
      {panelBody}
    </ModalShell>
  );
}

export function AssetUploadDialog(
  props: Omit<Extract<AssetUploadWizardProps, { variant: 'modal' }>, 'variant'>,
) {
  return <AssetUploadWizard variant="modal" {...props} />;
}
