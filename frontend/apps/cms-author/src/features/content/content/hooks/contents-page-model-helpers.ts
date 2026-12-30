
import { normalizeBindingParams, validateBindingParams } from '@/features/content/content/lib/binding-params-form';
import { buildSiteNodePublicPathDisplay, normalizeDisplayPath, TARGET_NAME_LABEL_BY_NODE_ROLE } from '@/features/content/content/lib/model/ContentsPageShared';
import type { ContentResponse } from '@/features/content/types/types/content';
import type { SiteNode, SiteNodeUpsertRequest } from '@/features/content/types/types/site-node';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson, type ApiResponse } from '@sunset/api-common';

export type ToastPush = ReturnType<typeof useToast>['push'];

export type SaveNodeDependencies = Readonly<{
  siteNodes: readonly SiteNode[];
  editingNodeDescendantsCount: number;
  nodeForm: SiteNodeUpsertRequest;
  editingNodeId: number | null;
  ensureNodeRequiredFields: (params: {
    nameTrimmed: string;
    slugTrimmed: string;
    bindingRefTrimmed: string;
    bindingRefRequired: boolean;
  }) => boolean;
  saveLeafCmsContent: (params: {
    nameTrimmed: string;
    slugTrimmed: string;
    parentId: number | null;
  }) => Promise<void>;
  persistSiteNode: (params: {
    payload: SiteNodeUpsertRequest;
    targetId: number | null;
  }) => Promise<ApiResponse<SiteNode>>;
  applyFolderCreateUiFeedback: (createdNode: SiteNode) => void;
  setNodeModalOpen: (open: boolean) => void;
  toast: ToastPush;
}>;

export async function fetchContentForCopy(params: {
  copySourceContentId: number;
  toast: ToastPush;
}): Promise<
  | {
      ok: true;
      metadata: Record<string, unknown> | null;
      contentTypeId: number | null;
    }
  | { ok: false }
> {
  const source = await apiFetchJson<ContentResponse>(
    `/api/admin/content/contents/${params.copySourceContentId}`,
  );
  if (source.success && source.data != null) {
    return {
      ok: true,
      metadata: source.data.metadata ?? null,
      contentTypeId: source.data.contentTypeId ?? null,
    };
  }
  params.toast({
    title: '콘텐츠 복사 실패',
    description: source.message ?? '원본 콘텐츠를 불러오지 못했습니다.',
    variant: 'warning',
  });
  return { ok: false };
}

export function toastLeafCmsCreateFailure(params: {
  toast: ToastPush;
  isCopyMode: boolean;
  description: string;
  variant: 'warning' | 'destructive';
}) {
  params.toast({
    title: params.isCopyMode ? '콘텐츠 복사 실패' : '제작 콘텐츠 생성 실패',
    description: params.description,
    variant: params.variant,
  });
}

export function cloneMetadataForCreate(
  metadata: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (metadata == null) {
    return null;
  }
  if (typeof structuredClone === 'function') {
    return structuredClone(metadata);
  }
  // structuredClone이 없는 런타임에서는 metadata를 수정하지 않으므로 그대로 전달한다.
  return metadata;
}

export async function persistFolderOrModuleSiteNode(
  deps: SaveNodeDependencies,
  nameTrimmed: string,
  slugTrimmed: string,
  bindingRefTrimmed: string,
): Promise<void> {
  const bindingRefOut = bindingRefTrimmed.length > 0 ? bindingRefTrimmed : null;
  const payload: SiteNodeUpsertRequest = {
    ...deps.nodeForm,
    bindingRef: bindingRefOut,
    // 템플릿 설정은 APP_SCREEN 노드만 저장한다. 빈 값·미완성 항목은 정리한다.
    bindingParams:
      deps.nodeForm.bindingType === 'APP_SCREEN'
        ? normalizeBindingParams(deps.nodeForm.bindingParams)
        : null,
    slugSegment: slugTrimmed,
    name: nameTrimmed,
  };
  try {
    const result = await deps.persistSiteNode({
      payload,
      targetId: deps.editingNodeId,
    });
    if (!result.success) {
      deps.toast({
        title: '노드 저장 실패',
        description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      });
      return;
    }
    deps.toast({
      title:
        deps.editingNodeId == null
          ? '노드가 생성되었습니다'
          : '노드가 수정되었습니다',
      variant: 'success',
    });
    if (
      deps.editingNodeId == null &&
      deps.nodeForm.nodeRole === 'FOLDER' &&
      result.data != null
    ) {
      deps.applyFolderCreateUiFeedback(result.data);
    }
    deps.setNodeModalOpen(false);
  } catch (err) {
    const description =
      err instanceof Error ? err.message : '요청 처리 중 오류가 발생했습니다.';
    deps.toast({
      title: '노드 저장 실패',
      description,
      variant: 'destructive',
    });
  }
}

export async function executeSaveNode(deps: SaveNodeDependencies): Promise<void> {
  const nameTrimmed = deps.nodeForm.name.trim();
  const slugTrimmed = deps.nodeForm.slugSegment.trim();
  const bindingRefTrimmed = deps.nodeForm.bindingRef?.trim() ?? '';
  const bindingRefRequired =
    deps.nodeForm.bindingType !== 'NONE' &&
    deps.nodeForm.nodeRole !== 'LEAF_CMS';
  const editingNode =
    deps.editingNodeId == null
      ? null
      : (deps.siteNodes.find((n) => n.id === deps.editingNodeId) ?? null);
  const isHomeRootNode =
    editingNode != null
    && editingNode.parentId == null
    && editingNode.path.trim() === '';
  const isRequiredFieldsValid = deps.ensureNodeRequiredFields({
    nameTrimmed,
    // 홈 루트는 slug가 없으므로 검증용으로만 채운다(저장값은 빈 slug 유지).
    slugTrimmed: isHomeRootNode && slugTrimmed.length === 0 ? 'home' : slugTrimmed,
    bindingRefTrimmed,
    bindingRefRequired,
  });
  if (!isRequiredFieldsValid) {
    return;
  }
  if (deps.nodeForm.bindingType === 'APP_SCREEN') {
    const bindingErrors = validateBindingParams(
      deps.nodeForm.bindingParams,
      deps.nodeForm.bindingRef,
    );
    if (bindingErrors.length > 0) {
      deps.toast({
        title: '템플릿 설정을 확인해 주세요',
        description: bindingErrors[0],
        variant: 'warning',
      });
      return;
    }
  }

  if (deps.editingNodeId != null && deps.editingNodeDescendantsCount > 0) {
    if (editingNode != null) {
      const oldUrlDisplay = normalizeDisplayPath(editingNode.path);
      const newUrlDisplay = buildSiteNodePublicPathDisplay(
        deps.siteNodes,
        deps.nodeForm.parentId,
        slugTrimmed,
      );
      if (oldUrlDisplay !== newUrlDisplay) {
        deps.toast({
          title: 'URL을 변경할 수 없습니다',
          description:
            '하위 노드 존재 시 URL (slug segment)은 변경할 수 없습니다.',
          variant: 'warning',
        });
        return;
      }
    }
  }

  const modeText = deps.editingNodeId == null ? '생성' : '수정';
  const targetName = nameTrimmed;
  const targetTypeText =
    deps.nodeForm.nodeRole === 'LEAF_CMS' ? '제작 콘텐츠' : '사이트 노드';
  const targetNameLabel =
    TARGET_NAME_LABEL_BY_NODE_ROLE[deps.nodeForm.nodeRole];
  const proceed = await confirmAction(
    `${targetTypeText}를 ${modeText}하시겠습니까?\n${targetNameLabel}: ${targetName}`,
  );
  if (!proceed) {
    return;
  }
  if (deps.nodeForm.nodeRole === 'LEAF_CMS') {
    await deps.saveLeafCmsContent({
      nameTrimmed,
      slugTrimmed,
      parentId: deps.nodeForm.parentId,
    });
    return;
  }
  await persistFolderOrModuleSiteNode(
    deps,
    nameTrimmed,
    slugTrimmed,
    bindingRefTrimmed,
  );
}
