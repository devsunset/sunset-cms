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
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { type AssetDetailPanelTabKey } from '@/features/assets/asset/components/AssetDetailsPanel';
import { type SearchParamsLike } from '@/features/assets/asset/components/assets-page/assets-page-helpers';
import { parseTagsInput } from '@/features/assets/asset/lib/asset-metadata-ui';
import { getAssetById } from '@/features/assets/asset/services/assets';
import { type AssetResponse, type AssetUpdateRequest } from '@/features/assets/asset/types/asset';
import { confirmAction } from '@/shared/lib/confirm-action';

import {EffectiveTree } from './AssetsFolderTree';
import { ToastVariant } from './AssetsPageBadges';


export function useSyncExpandedFolderTreeEffect(
  effectiveTree: EffectiveTree,
  setExpandedYear: (y: string) => void,
  setExpandedMonth: (m: string) => void,
): void {
  useEffect(() => {
    const latest = effectiveTree.latestYear;
    if (!latest) {
      return;
    }
    setExpandedYear(latest);
    const latestMonths =
      effectiveTree.years.find((y) => y.year === latest)?.months ?? [];
    setExpandedMonth(
      latestMonths.length > 0 ? (latestMonths.at(-1)?.month ?? '') : '',
    );
  }, [
    effectiveTree.latestYear,
    effectiveTree.years,
    setExpandedMonth,
    setExpandedYear,
  ]);
}

export function useAssetDetailFromUrlEffect(input: {
  readonly assetIdFromUrl: number | null;
  readonly panelFromUrl: string | null;
  readonly detailOpen: boolean;
  readonly selectedAssetId: number | undefined;
  readonly searchParams: SearchParamsLike;
  readonly router: ReturnType<typeof useRouter>;
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly setSelectedAsset: (a: AssetResponse) => void;
  readonly setDetailOpen: (v: boolean) => void;
  readonly setDetailTab: (t: AssetDetailPanelTabKey) => void;
}): void {
  useEffect(() => {
    if (input.assetIdFromUrl == null) {
      return;
    }
    if (input.detailOpen && input.selectedAssetId === input.assetIdFromUrl) {
      return;
    }

    let cancelled = false;
    void getAssetById(input.assetIdFromUrl)
      .then((a) => {
        if (cancelled) {
          return;
        }
        input.setSelectedAsset(a);
        input.setDetailOpen(true);
        if (input.panelFromUrl === 'version') {
          input.setDetailTab('versions');
        } else if (input.panelFromUrl === 'compliance') {
          input.setDetailTab('compliance');
        } else {
          input.setDetailTab('metadata');
        }
      })
      .catch((e) => {
        if (cancelled) {
          return;
        }
        input.push({
          title: '자산을 불러오지 못했습니다.',
          description: e instanceof Error ? e.message : undefined,
          variant: 'destructive',
        });
        const sp = new URLSearchParams(input.searchParams.toString());
        sp.delete('assetId');
        sp.delete('panel');
        const qs = sp.toString();
        input.router.replace(
          qs.length > 0 ? `/admin/assets/list?${qs}` : '/admin/assets/list',
          { scroll: false },
        );
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- input는 호출부에서 매 렌더 새 객체이므로 필드만 deps에 둔다
  }, [
    input.assetIdFromUrl,
    input.panelFromUrl,
    input.detailOpen,
    input.selectedAssetId,
    input.push,
    input.router,
    input.searchParams,
    input.setDetailOpen,
    input.setDetailTab,
    input.setSelectedAsset,
  ]);
}

export async function runBulkDeleteSelected(input: {
  readonly canDelete: boolean;
  readonly selectedCount: number;
  readonly selectedIds: ReadonlySet<number>;
  /** 1개 선택 시 목록에서 알 수 있으면 파일명(내부 숫자 ID 대신 표시) */
  readonly singleSelectedOriginalName: string | null;
  readonly bulkDeleteMutation: {
    mutateAsync: (ids: number[]) => Promise<{
      failed?: readonly unknown[];
      succeededIds: readonly number[];
    }>;
  };
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly onClearSelection: () => void;
}): Promise<void> {
  if (!input.canDelete) {
    input.push({ title: '삭제 권한이 없습니다.', variant: 'warning' });
    return;
  }
  if (input.selectedCount === 0) {
    input.push({ title: '삭제할 자산을 선택해 주세요.', variant: 'warning' });
    return;
  }

  const singleName = input.singleSelectedOriginalName?.trim() ?? '';
  let deleteConfirmMessage: string;
  if (input.selectedCount === 1) {
    if (singleName.length > 0) {
      deleteConfirmMessage = `자산을 삭제(휴지통 이동)하시겠습니까?\n파일: ${singleName}`;
    } else {
      deleteConfirmMessage = '자산을 삭제(휴지통 이동)하시겠습니까?';
    }
  } else {
    deleteConfirmMessage = `선택한 자산 ${input.selectedCount}개를 삭제(휴지통 이동)하시겠습니까?\n이 작업은 휴지통에서 복구할 수 있습니다.`;
  }
  const ok = await confirmAction(deleteConfirmMessage);
  if (!ok) return;

  try {
    const res = await input.bulkDeleteMutation.mutateAsync(
      Array.from(input.selectedIds),
    );
    const failed = res.failed?.length ?? 0;
    if (failed > 0) {
      input.push({
        title: '일부 자산 삭제에 실패했습니다.',
        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
        variant: 'destructive',
      });
    } else {
      input.push({
        title: `삭제 완료 (${res.succeededIds.length}개)`,
        variant: 'success',
      });
    }
    input.onClearSelection();
  } catch (e) {
    input.push({
      title: '삭제에 실패했습니다.',
      description: e instanceof Error ? e.message : undefined,
      variant: 'destructive',
    });
  }
}

export async function saveAssetTagsReplaceMode(input: {
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly selectedAssetInPage: AssetResponse;
  readonly tagsText: string;
  readonly updateMutation: {
    mutateAsync: (args: {
      id: number;
      body: AssetUpdateRequest;
    }) => Promise<unknown>;
  };
  readonly setTagsModalOpen: (open: boolean) => void;
}): Promise<void> {
  try {
    const body: AssetUpdateRequest = {
      altText: input.selectedAssetInPage.altText ?? '',
      tags: parseTagsInput(input.tagsText),
      title: input.selectedAssetInPage.title ?? undefined,
      description: input.selectedAssetInPage.description ?? undefined,
      checksumSha256: input.selectedAssetInPage.checksumSha256 ?? undefined,
      creatorTool: input.selectedAssetInPage.creatorTool ?? undefined,
    };
    await input.updateMutation.mutateAsync({
      id: input.selectedAssetInPage.id,
      body,
    });
    input.push({ title: '태그가 저장되었습니다.', variant: 'success' });
    input.setTagsModalOpen(false);
  } catch (e) {
    input.push({
      title: '태그 저장에 실패했습니다.',
      description: e instanceof Error ? e.message : undefined,
      variant: 'destructive',
    });
  }
}

export async function saveAssetTagsBulkMode(input: {
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly tags: string[];
  readonly ids: number[];
  readonly tagsEditMode: 'replace' | 'add' | 'remove';
  readonly bulkRemoveTagsMutation: {
    mutateAsync: (args: { ids: number[]; tags: string[] }) => Promise<{
      failed?: readonly unknown[];
      succeededIds: readonly number[];
    }>;
  };
  readonly bulkAddTagsMutation: {
    mutateAsync: (args: { ids: number[]; tags: string[] }) => Promise<{
      failed?: readonly unknown[];
      succeededIds: readonly number[];
    }>;
  };
  readonly setTagsModalOpen: (open: boolean) => void;
  readonly opLabel: string;
}): Promise<void> {
  try {
    const res =
      input.tagsEditMode === 'remove'
        ? await input.bulkRemoveTagsMutation.mutateAsync({
            ids: input.ids,
            tags: input.tags,
          })
        : await input.bulkAddTagsMutation.mutateAsync({
            ids: input.ids,
            tags: input.tags,
          });
    const failed = res.failed?.length ?? 0;
    if (failed > 0) {
      input.push({
        title: `일부 자산 태그 ${input.opLabel}에 실패했습니다.`,
        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
        variant: 'destructive',
      });
    } else {
      input.push({
        title: `태그가 ${input.opLabel}되었습니다.`,
        variant: 'success',
      });
    }
    input.setTagsModalOpen(false);
  } catch (e) {
    input.push({
      title: `태그 ${input.opLabel}에 실패했습니다.`,
      description: e instanceof Error ? e.message : undefined,
      variant: 'destructive',
    });
  }
}
