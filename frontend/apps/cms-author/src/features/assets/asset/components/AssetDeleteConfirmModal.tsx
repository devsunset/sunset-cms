'use client';

/**
 * 자산 목록·저장소 탐색·검색·Facet·상세가 한 화면에 모여 있다.
 *
 * 읽는 순서(데이터 흐름):
 * 1. URL `searchParams` ↔ 로컬 필터 상태 동기화(새로고침·공유 링크 대응).
 * 2. 저장소 그룹·연·월·일 + Facet + 검색어 → `useAssets` / `useAssetFacets`에 같은 스코프로 전달.
 * 3. 왼쪽 레일: `useAssetFolders` 결과를 `buildEffectiveTree`로 트리 UI용 구조로 변환.
 * 4. 본문: 그리드·리스트, 선택 시 일괄 작업, 카드 클릭 시 상세 `AssetDetailsPanel`.
 *
 * API·쿼리스트링 의미는 `services/assets.ts`, React Query 키는 `hooks/useAssets.ts` 등과 대응한다.
 */

import { useDeleteAsset } from '@/features/assets/asset/hooks/useDeleteAsset';
import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconTrash, IconX } from '@/shared/components/UiIcons';
import { useToastMutationError } from '@/shared/hooks/useToastMutationError';

import { Button } from '@sunset/ui';

export function AssetDeleteConfirmModal({
  open,
  asset,
  onClose,
  onDeleted,
}: Readonly<{
  open: boolean;
  asset: AssetResponse | null;
  onClose: () => void;
  onDeleted: () => void;
}>) {
  const deleteMutation = useDeleteAsset();
  const { push } = useToast();

  const isError = deleteMutation.isError;
  useToastMutationError(isError, deleteMutation.error, {
    title: '삭제에 실패했습니다',
  });

  if (!open || asset == null) return null;

  return (
    <ModalShell
      open={open}
      ariaLabelledBy="asset-delete-title"
      onClose={onClose}
      innerClassName="w-[min(100vw-2rem,26rem)]"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        <h2
          id="asset-delete-title"
          className="text-base font-semibold text-slate-900"
        >
          자산 삭제
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          <span className="font-medium text-slate-800">
            {asset.originalName}
          </span>{' '}
          을(를) 삭제합니다. 되돌릴 수 없습니다.
        </p>

        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg"
            onClick={onClose}
            disabled={deleteMutation.isPending}
          >
            <IconX className="mr-1 h-4 w-4" aria-hidden />
            취소
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="rounded-lg"
            disabled={deleteMutation.isPending}
            onClick={() =>
              deleteMutation.mutate(asset.id, {
                onSuccess: () => {
                  push({ title: '삭제 완료', variant: 'success' });
                  onClose();
                  onDeleted();
                },
              })
            }
          >
            <IconTrash className="mr-1 h-4 w-4" aria-hidden />
            {deleteMutation.isPending ? '삭제 중…' : '삭제'}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
