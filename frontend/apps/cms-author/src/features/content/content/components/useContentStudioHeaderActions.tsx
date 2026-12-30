'use client';

import { useEffect } from 'react';

import { openContentDiffInWindow } from '@/features/content/content/lib/content-review-windows';
import {
  workflowStatusBadgeClassName,
  workflowStatusLabel,
} from '@/features/content/content/lib/content-status';
import type { ContentResponse } from '@/features/content/types/types/content';
import { IconEye, IconSave, IconX } from '@/shared/components/UiIcons';

import { Button } from '@sunset/ui';

export function HeaderSettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.36 0 .71.05 1.04.15H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function useContentStudioHeaderActions(
  params: Readonly<{
    content: ContentResponse | null;
    contentQueryError: unknown;
    isLoading: boolean;
    id: number;
    canContentUpdate: boolean;
    isPending: boolean;
    openDeployWizardAfterApprovalCheck: () => void;
    openCancelWizardAfterApprovalCheck: () => void;
    openProperties: () => void;
    openPreview: () => void;
    openLifecycle: () => void;
    setHeaderActions: (actions: React.ReactNode) => void;
    deployApprovalPills?: ReadonlyArray<
      Readonly<{ label: string; className: string }>
    > | null;
    deployInProgress?: boolean;
    cancelInProgress?: boolean;
    /** 우상단 저장(primary). 폼 제출을 트리거한다. */
    onSave?: () => void;
    saveBlocked?: boolean;
  }>,
) {
  const {
    content,
    contentQueryError,
    isLoading,
    id,
    canContentUpdate,
    isPending,
    openDeployWizardAfterApprovalCheck,
    openCancelWizardAfterApprovalCheck,
    openProperties,
    openPreview,
    openLifecycle,
    setHeaderActions,
    deployApprovalPills,
    deployInProgress,
    cancelInProgress,
    onSave,
    saveBlocked,
  } = params;
  useEffect(() => {
    if (isLoading || contentQueryError != null || content == null) {
      setHeaderActions(null);
      return;
    }
    const serviceStatusCode = content.serviceStatus ?? '';
    const isPublished = serviceStatusCode === 'PUBLISHED';
    const workflowStatusCode = (content.workflowStatus ?? '').trim();
    let cancelTitle: string | undefined;
    if (cancelInProgress) {
      cancelTitle =
        '발행 취소 승인 요청이 진행 중입니다. 결재가 완료된 뒤 다시 신청할 수 있습니다.';
    } else if (!isPublished) {
      cancelTitle =
        '발행(PUBLISHED) 상태에서만 발행 취소를 신청할 수 있습니다.';
    }

    setHeaderActions(
      <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-start gap-2 [word-break:keep-all] sm:max-w-[22rem] sm:justify-end md:max-w-[24rem] lg:max-w-[30rem] xl:max-w-[56rem]">
        {(deployApprovalPills ?? []).map((p) => (
          <output
            key={`${p.label}:${p.className}`}
            className={`m-0 inline-flex h-8 shrink-0 items-center justify-center rounded-full px-3 text-[11px] font-semibold whitespace-nowrap  ring-1 ring-inset ${p.className}`}
            aria-label={`발행요청 정보: ${p.label}`}
            title={`발행요청 정보: ${p.label}`}
          >
            {p.label}
          </output>
        ))}
        <output
          id="content-workflow-status-display"
          className={`m-0 inline-flex h-8 max-w-full shrink-0 items-center justify-center rounded-full px-3 text-[11px] font-semibold whitespace-nowrap  ring-1 ring-inset ${workflowStatusBadgeClassName(
            workflowStatusCode,
          )}`}
          aria-label={`콘텐츠 워크플로 상태: ${workflowStatusLabel(workflowStatusCode)}`}
        >
          <span
            aria-hidden
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              isPublished ? 'bg-muted0' : 'bg-muted0'
            }`}
          />
          {workflowStatusLabel(workflowStatusCode)}
        </output>
        {canContentUpdate ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 whitespace-nowrap"
            disabled={isPending || deployInProgress}
            title={
              deployInProgress
                ? '발행 승인 요청이 진행 중입니다. 결재가 완료된 뒤 다시 신청할 수 있습니다.'
                : undefined
            }
            onClick={openDeployWizardAfterApprovalCheck}
          >
            <IconSave className="mr-1" />
            발행신청
          </Button>
        ) : null}
        {canContentUpdate ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 whitespace-nowrap"
            disabled={isPending || !isPublished || cancelInProgress}
            title={cancelTitle}
            onClick={openCancelWizardAfterApprovalCheck}
          >
            <IconX className="mr-1" />
            발행취소
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 whitespace-nowrap"
          disabled={isPending}
          onClick={() => {
            openContentDiffInWindow(id);
          }}
          aria-label="Diff 보기"
        >
          <IconEye className="mr-1" />
          Diff 보기
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 whitespace-nowrap"
          disabled={isPending}
          onClick={openProperties}
          aria-label="페이지 속성 및 메타정보"
        >
          <HeaderSettingsIcon />
          <span className="ml-2">속성</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 whitespace-nowrap"
          disabled={isPending}
          onClick={openLifecycle}
          aria-label="예약 발행·만료·리비전 이력"
        >
          일정·이력
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 whitespace-nowrap"
          disabled={isPending}
          data-testid="content-form-preview"
          onClick={openPreview}
        >
          <IconEye className="mr-1" />
          미리보기
        </Button>
        {canContentUpdate && onSave ? (
          <Button
            type="button"
            className="h-8 shrink-0 whitespace-nowrap"
            disabled={isPending || saveBlocked}
            data-testid="content-form-submit"
            title={saveBlocked ? '저장할 수 없습니다' : '저장하기'}
            onClick={onSave}
          >
            <IconSave className="mr-1" />
            {isPending ? '처리 중...' : '저장'}
          </Button>
        ) : null}
      </div>,
    );
    return () => {
      setHeaderActions(null);
    };
  }, [
    canContentUpdate,
    cancelInProgress,
    content,
    contentQueryError,
    deployApprovalPills,
    deployInProgress,
    id,
    isLoading,
    isPending,
    openCancelWizardAfterApprovalCheck,
    openDeployWizardAfterApprovalCheck,
    openPreview,
    openProperties,
    openLifecycle,
    onSave,
    saveBlocked,
    setHeaderActions,
  ]);
}
