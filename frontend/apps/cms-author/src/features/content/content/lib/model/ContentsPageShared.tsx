import Link from 'next/link';

import {
  serviceStatusLabel,
  workflowStatusBadgeClassName,
  workflowStatusLabel,
} from '@/features/content/content/lib/content-status';
import {
  deployRequestTypeLabel,
  deployRequestTypePillClassName,
  deployStatusLabel,
  deployStatusPillClassName,
} from '@/features/content/deploy/lib/deploy-status-display';
import type { DeployLatestRequestByContentResponse } from '@/features/content/deploy/types';
import type { ContentResponse } from '@/features/content/types/types/content';
import type {
  SiteNode,
  SiteNodeUpsertRequest,
} from '@/features/content/types/types/site-node';
import { IconSearch } from '@/shared/components/UiIcons';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { formatDateTimeDisplay } from '@sunset/ui';

export const CONTENT_PAGE_SIZE_OPTIONS = [50, 100, 150, 200, 250] as const;
export type ContentPageSizeOption = (typeof CONTENT_PAGE_SIZE_OPTIONS)[number];
export const PAGE_SIZE: ContentPageSizeOption = 50;

export const NODE_ROLE_LABELS: Record<
  SiteNodeUpsertRequest['nodeRole'],
  string
> = {
  FOLDER: '경로',
  LEAF_CMS: '제작 콘텐츠',
  LEAF_MODULE: '개발 콘텐츠',
};

const BINDING_TYPE_LABELS: Record<
  SiteNodeUpsertRequest['bindingType'],
  string
> = {
  NONE: '미연결',
  CMS_CONTENT: '콘텐츠 URL (slug-segment)',
  APP_SCREEN: '개발 콘텐츠 정보',
};
export const TARGET_NAME_LABEL_BY_NODE_ROLE: Record<
  SiteNodeUpsertRequest['nodeRole'],
  string
> = {
  FOLDER: '노드명',
  LEAF_CMS: '콘텐츠 제목',
  LEAF_MODULE: '노드명',
};

const ALLOWED_BINDING_TYPES_BY_ROLE: Record<
  SiteNodeUpsertRequest['nodeRole'],
  readonly SiteNodeUpsertRequest['bindingType'][]
> = {
  FOLDER: ['NONE', 'APP_SCREEN'],
  LEAF_CMS: ['CMS_CONTENT'],
  LEAF_MODULE: ['APP_SCREEN'],
};

export function isSiteTreeVisibleRole(nodeRole: string): boolean {
  // 작성 화면 트리에는 경로(FOLDER)와 개발콘텐츠 노드(LEAF_MODULE)만 노출한다.
  return nodeRole === 'FOLDER' || nodeRole === 'LEAF_MODULE';
}

export function allowedBindingTypesByRole(
  nodeRole: SiteNodeUpsertRequest['nodeRole'],
): readonly SiteNodeUpsertRequest['bindingType'][] {
  switch (nodeRole) {
    case 'FOLDER':
      return ALLOWED_BINDING_TYPES_BY_ROLE.FOLDER;
    case 'LEAF_CMS':
      return ALLOWED_BINDING_TYPES_BY_ROLE.LEAF_CMS;
    case 'LEAF_MODULE':
      return ALLOWED_BINDING_TYPES_BY_ROLE.LEAF_MODULE;
    default:
      return ALLOWED_BINDING_TYPES_BY_ROLE.FOLDER;
  }
}

export function bindingTypeLabel(
  bindingType: SiteNodeUpsertRequest['bindingType'],
): string {
  switch (bindingType) {
    case 'NONE':
      return BINDING_TYPE_LABELS.NONE;
    case 'CMS_CONTENT':
      return BINDING_TYPE_LABELS.CMS_CONTENT;
    case 'APP_SCREEN':
      return BINDING_TYPE_LABELS.APP_SCREEN;
    default:
      return BINDING_TYPE_LABELS.NONE;
  }
}

export function bindingRefPlaceholder(
  bindingType: SiteNodeUpsertRequest['bindingType'],
): string {
  if (bindingType === 'CMS_CONTENT') {
    return '콘텐츠 slug-segment';
  }
  if (bindingType === 'APP_SCREEN') {
    return '예: DEFAULT, HOME_MAIN';
  }
  return '';
}

export function bindingRefHelpText(
  bindingType: SiteNodeUpsertRequest['bindingType'],
): string {
  if (bindingType === 'APP_SCREEN') {
    return '목록에서 화면 키를 선택합니다. DEFAULT는 해당 노드 URL 하위 제작 콘텐츠 목록을 표시합니다.';
  }
  if (bindingType === 'CMS_CONTENT') {
    return '최종 콘텐츠 slug-segment를 입력합니다. 예) kb-able-plus-guide';
  }
  return '';
}

export function validateNodeRequiredFields(params: {
  nameTrimmed: string;
  slugTrimmed: string;
  bindingRefTrimmed: string;
  bindingRefRequired: boolean;
}): string | null {
  // 모달 저장 전에 프런트에서 빠르게 검증해 불필요한 API 호출을 줄인다.
  if (params.nameTrimmed.length === 0) {
    return '콘텐츠 제목을 입력해주세요.';
  }
  if (params.slugTrimmed.length === 0) {
    return 'URL (slug segment)을 입력해주세요.';
  }
  if (!isValidSlugSegment(params.slugTrimmed)) {
    return 'URL (slug segment)은 소문자/숫자/대시(-)만 허용되며, / 는 사용할 수 없습니다.';
  }
  if (params.bindingRefRequired && params.bindingRefTrimmed.length === 0) {
    return '바인딩 값을 입력해주세요.';
  }
  return null;
}

export function isValidSlugSegment(value: string): boolean {
  // 백엔드 slug 규칙과 동일한 핵심 제약(소문자/숫자/단일 대시)을 프런트에서 선검증
  if (value.length === 0) {
    return false;
  }
  if (value.startsWith('-') || value.endsWith('-')) {
    return false;
  }
  let prevDash = false;
  for (const ch of value) {
    const isLowerAlpha = ch >= 'a' && ch <= 'z';
    const isNumber = ch >= '0' && ch <= '9';
    const isDash = ch === '-';
    if (!isLowerAlpha && !isNumber && !isDash) {
      return false;
    }
    if (isDash && prevDash) {
      return false;
    }
    prevDash = isDash;
  }
  return true;
}

export function normalizeSlugSegmentInput(raw: string): string {
  // 입력 중 허용 문자만 통과시키고 연속 대시/선행 대시를 제거해 UX를 안정화한다.
  const lower = raw.toLowerCase();
  let out = '';
  let prevDash = false;
  for (const ch of lower) {
    const isLowerAlpha = ch >= 'a' && ch <= 'z';
    const isNumber = ch >= '0' && ch <= '9';
    const isDash = ch === '-';
    if (!isLowerAlpha && !isNumber && !isDash) {
      continue;
    }
    if (isDash) {
      if (out.length === 0 || prevDash) {
        continue;
      }
      prevDash = true;
      out += ch;
      continue;
    }
    prevDash = false;
    out += ch;
  }
  return out;
}

export function normalizeDisplayPath(
  rawPath: string | null | undefined,
): string {
  // DB path가 빈 문자열(root)인 경우에도 UI는 '/'로 일관 표기한다.
  const path = (rawPath ?? '').trim();
  if (path.length === 0) {
    return '/';
  }
  const withoutLeadingSlash = path.startsWith('/') ? path.slice(1) : path;
  return `/${withoutLeadingSlash}`;
}

/** 백엔드 `SiteNodeService.buildPath`와 동일한 규칙으로 저장 시 반영될 공개 경로를 UI 표기 형태로 만든다. */
export function buildSiteNodePublicPathDisplay(
  siteNodes: readonly SiteNode[],
  parentId: number | null,
  slugSegment: string,
): string {
  const slug = slugSegment.trim();
  if (parentId == null) {
    return normalizeDisplayPath(slug);
  }
  const parent = siteNodes.find((n) => n.id === parentId);
  if (parent == null) {
    return normalizeDisplayPath(slug);
  }
  const p = parent.path.trim();
  const combined = p.length === 0 ? `/${slug}` : `${p}/${slug}`;
  return normalizeDisplayPath(combined);
}

export function buildContentColumns(params: {
  onLivePreview: (content: ContentResponse) => void;
  onRevisionPreview: (content: ContentResponse) => void;
  /** siteNodeId → name path(MENU1 > TEST) 표시용(없으면 slug 기반 path로 폴백) */
  siteNodes?: readonly SiteNode[];
  /** 제목 링크 목적지 (기본: CMS Studio `/admin/content/contents/studio/[id]`) */
  getContentEditHref?: (id: number) => string;
  /** false면 제목은 스튜디오로 링크하지 않고 읽기 전용 텍스트만 표시(CONTENT UPDATE 없음) */
  canLinkTitleToStudio?: boolean;
  /** 콘텐츠별 최신 발행(또는 취소) 결재 상태 */
  latestDeployReqByContentId?: ReadonlyMap<
    number,
    DeployLatestRequestByContentResponse
  >;
}): SystemColumnDef<ContentResponse, unknown>[] {
  // 테이블 컬럼 정의를 분리해 화면/모델 훅 양쪽에서 동일 규칙(상태 배지/액션)을 재사용한다.
  const hrefForContent =
    params.getContentEditHref ??
    ((id: number) => `/admin/content/contents/studio/${id}`);
  const canLinkTitleToStudio = params.canLinkTitleToStudio !== false;
  const siteNodes = params.siteNodes ?? [];
  const siteNodeById = new Map(siteNodes.map((n) => [n.id, n]));
  const siteNodeIdByPath = new Map(siteNodes.map((n) => [n.path, n.id]));

  const buildSiteNodeNamePath = (row: ContentResponse): string | null => {
    const serverValue = (row.siteNodeNamePath ?? '').trim();
    if (serverValue.length > 0) {
      return serverValue;
    }
    // Prefer siteNodeId (stable), fallback to matching by stored path.
    const directId = row.siteNodeId ?? null;
    const resolvedId =
      directId ??
      (row.siteNodePath == null
        ? null
        : (siteNodeIdByPath.get(row.siteNodePath.trim()) ?? null));
    if (resolvedId == null) {
      return null;
    }
    const parts: string[] = [];
    const visited = new Set<number>();
    let curId: number | null = resolvedId;
    while (curId != null) {
      if (visited.has(curId)) break;
      visited.add(curId);
      const node = siteNodeById.get(curId);
      if (node == null) break;
      parts.push(node.name);
      curId = node.parentId;
    }
    if (parts.length === 0) {
      return null;
    }
    const pathParts = [...parts].reverse();
    return pathParts.join(' > ');
  };
  return [
    {
      accessorKey: 'id',
      header: 'ID',
      size: 72,
      meta: { align: 'center' },
      cell: ({ row }) => (
        <span className="block w-full text-center font-mono text-sm text-slate-600 tabular-nums">
          {row.original.id}
        </span>
      ),
    },
    {
      id: 'sitePath',
      accessorFn: (row) =>
        buildSiteNodeNamePath(row) ??
        normalizeDisplayPath(row.siteNodePath) ??
        '',
      header: '경로',
      size: 220,
      meta: { align: 'left' },
      cell: ({ row }) => (
        <span
          className="block max-w-[210px] truncate text-sm text-slate-700"
          title={
            buildSiteNodeNamePath(row.original) ??
            normalizeDisplayPath(row.original.siteNodePath) ??
            ''
          }
        >
          {buildSiteNodeNamePath(row.original) ??
            normalizeDisplayPath(row.original.siteNodePath) ??
            '—'}
        </span>
      ),
    },
    {
      accessorKey: 'title',
      header: '제목',
      size: 300,
      cell: ({ row }) =>
        canLinkTitleToStudio ? (
          <Link
            href={hrefForContent(row.original.id)}
            className="block max-w-[280px] truncate font-medium text-foreground hover:text-foreground hover:underline"
            title={row.original.title}
          >
            {row.original.title}
          </Link>
        ) : (
          <span
            className="block max-w-[280px] truncate font-medium text-slate-800"
            title={row.original.title}
          >
            {row.original.title}
          </span>
        ),
    },
    {
      id: 'deployApprovalStatus',
      accessorFn: (row) => {
        const hit = params.latestDeployReqByContentId?.get(row.id) ?? null;
        return hit?.status ? deployStatusLabel(hit.status) : '';
      },
      header: '상태',
      size: 90,
      meta: { align: 'center' },
      cell: ({ row }) => {
        const hit =
          params.latestDeployReqByContentId?.get(row.original.id) ?? null;
        if (!hit?.status) {
          return <span className="text-sm text-slate-400">—</span>;
        }
        const label = deployStatusLabel(hit.status);
        const cls = deployStatusPillClassName(hit.status);
        const typeLabel = hit.requestType
          ? deployRequestTypeLabel(hit.requestType)
          : '';
        const typeCls = hit.requestType
          ? deployRequestTypePillClassName(hit.requestType)
          : '';
        return (
          <div className="inline-flex max-w-full items-center justify-center gap-1 whitespace-nowrap">
            {typeLabel.length > 0 ? (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${typeCls}`}
                title={hit.requestType}
              >
                {typeLabel}
              </span>
            ) : null}
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}
              title={hit.status}
            >
              {label}
            </span>
          </div>
        );
      },
    },
    {
      id: 'serviceStatus',
      accessorFn: (row) => row.serviceStatus ?? row.status ?? '',
      header: '발행 상태',
      size: 130,
      meta: { align: 'center' },
      cell: ({ row }) => {
        // 발행 상태 배지 + 빠른 미리보기 액션 아이콘(읽기 전용)
        const serviceStatusCode =
          row.original.serviceStatus ?? row.original.status ?? '-';
        const serviceStatus = serviceStatusLabel(serviceStatusCode);
        return (
          <div className="flex w-full justify-center px-0.5">
            <div className="flex w-full max-w-[10.5rem] items-center gap-1.5">
              <div className="flex min-w-0 flex-1 items-center justify-center">
                <span
                  className={`inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${serviceStatusBadgeClass(
                    row.original.serviceStatus ?? row.original.status,
                  )}`}
                  title={serviceStatusCode}
                >
                  {serviceStatus}
                </span>
              </div>
              <button
                type="button"
                aria-label="마스터(저장본) 미리보기"
                title="발행본 미리보기"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                onClick={() => {
                  params.onLivePreview(row.original);
                }}
              >
                <IconSearch className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      },
    },
    {
      id: 'serviceStatusAt',
      accessorFn: (row) => row.updatedAt ?? row.createdAt ?? '',
      header: '발행 상태 시각',
      size: 176,
      meta: { align: 'center' },
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap text-slate-500 tabular-nums">
          {formatDateTimeDisplay(
            row.original.updatedAt ?? row.original.createdAt,
          )}
        </span>
      ),
    },
    {
      id: 'serviceStatusActor',
      accessorFn: (row) => row.serviceStatusActorUsername ?? '',
      header: '발행 상태 작성자',
      size: 164,
      meta: { align: 'center' },
      cell: ({ row }) => (
        <span className="text-sm text-slate-700">
          {row.original.serviceStatusActorUsername ?? '—'}
        </span>
      ),
    },
    {
      id: 'workflowStatus',
      accessorFn: (row) => row.workflowStatus ?? '',
      header: '워크플로우 상태',
      size: 140,
      meta: { align: 'center' },
      cell: ({ row }) => {
        // 워크플로 상태는 "리비전(workflow_status)"만 표시한다.
        // 리비전이 없는 콘텐츠(예: PUBLISHED 라이브만 존재)는 워크플로가 없으므로 '-'로 표기해 발행 상태와 혼동을 방지한다.
        const workflowStatusCode = row.original.workflowStatus;
        const workflowStatus = workflowStatusCode
          ? workflowStatusLabel(workflowStatusCode)
          : '—';
        // 활성 리비전이 없으면 API `/by-slug/.../revision`도 없음 → 미리보기 버튼은 비활성(발행 상태 열의 라이브 미리보기 사용).
        const canRevisionPreview =
          workflowStatusCode != null && workflowStatusCode.trim().length > 0;
        return (
          <div className="flex w-full justify-center px-0.5">
            <div className="flex w-full max-w-[10.5rem] items-center gap-1.5">
              <div className="flex min-w-0 flex-1 items-center justify-center">
                {workflowStatusCode ? (
                  <span
                    className={`inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${workflowStatusBadgeClassName(
                      workflowStatusCode,
                    )}`}
                    title={workflowStatusCode}
                  >
                    {workflowStatus}
                  </span>
                ) : (
                  <span className="text-sm text-slate-400">—</span>
                )}
              </div>
              {canRevisionPreview ? (
                <button
                  type="button"
                  aria-label="작업본(리비전) 미리보기"
                  title="작업본(리비전) 미리보기"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  onClick={() => {
                    params.onRevisionPreview(row.original);
                  }}
                >
                  <IconSearch className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span
                  className="inline-block h-6 w-6 shrink-0"
                  title="활성 작업본이 없습니다. 발행 상태 열의 미리보기(라이브)를 사용하세요."
                  aria-hidden
                />
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'workflowStatusAt',
      accessorFn: (row) =>
        row.workflowStatus != null && row.workflowStatus.trim().length > 0
          ? (row.updatedAt ?? row.createdAt ?? '')
          : '',
      header: '워크플로우 상태 시각',
      size: 176,
      meta: { align: 'center' },
      cell: ({ row }) => {
        // 워크플로 "시각"은 활성 리비전의 상태 시각이 있어야 의미가 있다.
        // 현재 리스트 DTO에는 리비전 updatedAt이 별도로 없으므로, 워크플로가 없는 경우에는 라이브 updatedAt을 보여주지 않는다.
        if (!row.original.workflowStatus) {
          return <span className="text-sm text-slate-400">—</span>;
        }
        return (
          <span className="text-sm whitespace-nowrap text-slate-500 tabular-nums">
            {formatDateTimeDisplay(
              row.original.updatedAt ?? row.original.createdAt,
            )}
          </span>
        );
      },
    },
    {
      id: 'workflowStatusActor',
      accessorFn: (row) => row.workflowStatusActorUsername ?? '',
      header: '워크플로우 상태 작성자',
      size: 176,
      meta: { align: 'center' },
      cell: ({ row }) => (
        <span className="text-sm text-slate-700">
          {row.original.workflowStatusActorUsername ?? '—'}
        </span>
      ),
    },
  ];
}

function serviceStatusBadgeClass(status: string): string {
  // 발행 상태는 "라이브 운영 상태" 관점으로 색을 분리한다.
  switch (status) {
    case 'PUBLISHED':
      return 'bg-muted text-emerald-800 ring-1 ring-emerald-600/15';
    case 'UNPUBLISHED':
    case 'DRAFT':
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-500/15';
    case 'ARCHIVED':
      return 'bg-muted text-foreground ring-1 ring-amber-600/15';
    case 'INACTIVE':
      return 'bg-zinc-100 text-zinc-800 ring-1 ring-zinc-500/15';
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-500/15';
  }
}

// 상태 라벨/색상은 `deploy-status-display` 공통 유틸을 사용한다.

export function initialNodeForm(
  parentId: number | null = null,
): SiteNodeUpsertRequest {
  // 생성 모달 초기 상태: 기본은 제작 콘텐츠(LEAF_CMS)
  return {
    parentId,
    name: '',
    slugSegment: '',
    nodeRole: 'LEAF_CMS',
    bindingType: 'CMS_CONTENT',
    bindingRef: null,
    bindingParams: null,
    nameI18n: null,
    status: 'ACTIVE',
    sortOrder: 100,
  };
}

export function nodeStatusBadgeClass(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-muted text-emerald-800 ring-1 ring-emerald-600/15';
    case 'INACTIVE':
      return 'bg-muted text-foreground ring-1 ring-amber-600/15';
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-500/15';
  }
}

export function nodeModalTitleByMode(
  editingNodeId: number | null,
  isCmsCreateFixedMode: boolean,
): string {
  if (editingNodeId != null) return '노드 수정';
  if (isCmsCreateFixedMode) return '콘텐츠 제작 추가';
  return '노드 추가';
}

type VisibleTreeItem = Readonly<{
  node: SiteNode;
  depth: number;
  hasChildren: boolean;
}>;

export function buildVisibleTree(
  childrenByParentId: ReadonlyMap<number | null, SiteNode[]>,
  expandedNodeIds: ReadonlySet<number>,
): VisibleTreeItem[] {
  // 확장(expanded) 상태를 반영한 "보이는 노드" 리스트를 DFS로 생성한다.
  const out: VisibleTreeItem[] = [];
  const walk = (parentId: number | null, depth: number) => {
    const children = (childrenByParentId.get(parentId) ?? []).filter((n) =>
      isSiteTreeVisibleRole(n.nodeRole),
    );
    for (const node of children) {
      const visibleChildCount = (childrenByParentId.get(node.id) ?? []).filter(
        (n) => isSiteTreeVisibleRole(n.nodeRole),
      ).length;
      const hasChildren = visibleChildCount > 0;
      out.push({ node, depth, hasChildren });
      if (hasChildren && expandedNodeIds.has(node.id)) walk(node.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export function toSafePageSize(next: number): ContentPageSizeOption {
  // 허용된 페이지 크기 집합 외 값은 기본값으로 되돌린다.
  return CONTENT_PAGE_SIZE_OPTIONS.includes(next as ContentPageSizeOption)
    ? (next as ContentPageSizeOption)
    : PAGE_SIZE;
}

export function includeDescendantsLabel(includeDescendants: boolean): string {
  return includeDescendants ? '하위 포함 조회' : '직접 노드만 조회';
}

export function nodeInputClassName(isEditLockedByChildren: boolean): string {
  // 하위 노드가 있을 때 수정 잠금 스타일을 통일해 오동작(편집 가능 오해)을 줄인다.
  return [
    'h-10 w-full rounded-md border px-3 text-sm',
    isEditLockedByChildren
      ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-600'
      : 'border-slate-300 bg-white text-slate-900',
  ].join(' ');
}
