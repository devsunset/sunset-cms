'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  FILTER_CONTROL_CLASS,
  TextField,
} from '@/shared/components/FilterControls';
import { PaginationNumberBar } from '@/shared/components/ListPaging';
import {
  IconCheck,
  IconCopy,
  IconRotateCcw,
  IconX,
} from '@/shared/components/ui-icons';
import { useClientPagination } from '@/shared/hooks/useClientPagination';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  AI_TASKS,
  aiTaskLabel,
  formatDateTime,
  formatNumber,
  tokenUsagePercent,
} from '../lib/geo-logic';
import { geoApi } from '../services/geo-api';
import type { AiGeneration, AiStatus } from '../types';
import {
  AsyncBlock,
  GeoButton,
  GeoDropdown,
  NoticeBanner,
  SectionCard,
} from './geo-ui';

import { cn } from '@sunset/ui';

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message.length > 0 ? e.message : fallback;
}

const TASK_OPTIONS = AI_TASKS.map((t) => ({ value: t.value, label: t.label }));

function statusBadge(status: string): { label: string; className: string } {
  const s = status.trim().toUpperCase();
  if (s === 'APPROVED')
    return {
      label: '승인됨',
      className: 'border-emerald-200 bg-emerald-100 text-emerald-800',
    };
  if (s === 'REJECTED')
    return {
      label: '거부됨',
      className: 'border-rose-200 bg-rose-100 text-rose-800',
    };
  if (s === 'PENDING' || s === 'COMPLETED' || s === 'GENERATED') {
    return {
      label: '검토 대기',
      className: 'border-amber-200 bg-amber-100 text-amber-800',
    };
  }
  if (s === 'FAILED' || s === 'ERROR')
    return {
      label: '실패',
      className: 'border-rose-200 bg-rose-100 text-rose-800',
    };
  return {
    label: status || '-',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  };
}

function isReviewable(status: string): boolean {
  const s = status.trim().toUpperCase();
  return s === 'PENDING' || s === 'COMPLETED' || s === 'GENERATED';
}

export function GeoAiPanel() {
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [task, setTask] = useState(AI_TASKS[0].value);
  const [contentId, setContentId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [latest, setLatest] = useState<AiGeneration | null>(null);

  const [generations, setGenerations] = useState<readonly AiGeneration[]>([]);
  const generationPaging = useClientPagination(generations, 5);
  const [generationsLoading, setGenerationsLoading] = useState(true);
  const [generationsError, setGenerationsError] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      setStatus(await geoApi.getAiStatus());
    } catch (e) {
      setStatusError(errorMessage(e, 'AI 상태를 불러오지 못했습니다.'));
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadGenerations = useCallback(async (contentIdValue: string) => {
    setGenerationsLoading(true);
    setGenerationsError(null);
    try {
      const trimmed = contentIdValue.trim();
      const id = trimmed.length > 0 ? Number.parseInt(trimmed, 10) : undefined;
      const data = await geoApi.listAiGenerations(
        id != null && Number.isInteger(id) && id > 0 ? id : undefined,
      );
      setGenerations(Array.isArray(data) ? data : []);
    } catch (e) {
      setGenerationsError(errorMessage(e, '생성 이력을 불러오지 못했습니다.'));
    } finally {
      setGenerationsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    void loadGenerations('');
  }, [loadStatus, loadGenerations]);

  const configured = status?.configured === true;
  const usagePercent = tokenUsagePercent(
    status?.monthlyTokensUsed,
    status?.monthlyTokenLimit,
  );
  const selectedTask = AI_TASKS.find((t) => t.value === task);

  const generate = async () => {
    if (!configured) {
      setNotice({
        tone: 'error',
        text: 'AI가 설정되지 않아 생성할 수 없습니다.',
      });
      return;
    }
    if (prompt.trim().length === 0 && sourceText.trim().length === 0) {
      setNotice({
        tone: 'error',
        text: '지시문 또는 원문 중 하나는 입력하세요.',
      });
      return;
    }
    const trimmedId = contentId.trim();
    const parsedId =
      trimmedId.length > 0 ? Number.parseInt(trimmedId, 10) : undefined;
    if (
      trimmedId.length > 0 &&
      (parsedId == null || !Number.isInteger(parsedId) || parsedId <= 0)
    ) {
      setNotice({ tone: 'error', text: '콘텐츠 ID는 양의 정수여야 합니다.' });
      return;
    }
    setGenerating(true);
    setNotice(null);
    try {
      const result = await geoApi.generateAi({
        contentId: parsedId,
        task,
        prompt: prompt.trim(),
        sourceText: sourceText.trim(),
      });
      setLatest(result);
      setNotice({
        tone: 'success',
        text: '생성이 완료되었습니다. 결과를 검토한 뒤 승인 또는 거부하세요.',
      });
      await Promise.all([loadStatus(), loadGenerations(contentId)]);
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, 'AI 생성에 실패했습니다.'),
      });
    } finally {
      setGenerating(false);
    }
  };

  const review = async (
    generation: AiGeneration,
    action: 'approve' | 'reject',
  ) => {
    const confirmed = await confirmAction(
      action === 'approve'
        ? '이 생성 결과를 승인하시겠습니까?\n승인된 결과만 콘텐츠 반영 대상으로 취급됩니다.'
        : '이 생성 결과를 거부하시겠습니까?',
    );
    if (!confirmed) return;
    setReviewingId(generation.generationId);
    setNotice(null);
    try {
      const updated =
        action === 'approve'
          ? await geoApi.approveAiGeneration(generation.generationId)
          : await geoApi.rejectAiGeneration(generation.generationId);
      setLatest((prev) =>
        prev?.generationId === updated.generationId
          ? { ...prev, ...updated }
          : prev,
      );
      setNotice({
        tone: 'success',
        text: action === 'approve' ? '승인했습니다.' : '거부했습니다.',
      });
      await loadGenerations(contentId);
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, '검토 처리에 실패했습니다.'),
      });
    } finally {
      setReviewingId(null);
    }
  };

  const copyOutput = async (output: string) => {
    try {
      await navigator.clipboard.writeText(output);
      setNotice({ tone: 'success', text: '생성 결과를 복사했습니다.' });
    } catch {
      setNotice({
        tone: 'error',
        text: '복사에 실패했습니다. 브라우저 권한을 확인하세요.',
      });
    }
  };

  const renderGeneration = (generation: AiGeneration) => {
    const badge = statusBadge(generation.status);
    const reviewing = reviewingId === generation.generationId;
    return (
      <div
        key={generation.generationId}
        className="rounded-lg border border-slate-200 p-3"
      >
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold',
              badge.className,
            )}
          >
            {badge.label}
          </span>
          <span className="text-sm font-semibold text-slate-800">
            {generation.task ? aiTaskLabel(generation.task) : 'AI 생성'} #
            {generation.generationId}
          </span>
          {generation.contentId == null ? null : (
            <span className="text-xs text-slate-500">
              콘텐츠 ID {generation.contentId}
            </span>
          )}
          {generation.tokensUsed == null ? null : (
            <span className="text-xs text-slate-500">
              토큰 {formatNumber(generation.tokensUsed)}
            </span>
          )}
          <span className="ml-auto text-xs text-slate-400">
            {formatDateTime(generation.createdAt)}
          </span>
        </div>
        {generation.output ? (
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-slate-50 p-3 font-sans text-sm leading-relaxed text-slate-800">
            {generation.output}
          </pre>
        ) : (
          <p className="py-3 text-center text-xs text-slate-400">
            생성 결과가 비어 있습니다.
          </p>
        )}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {generation.output ? (
            <GeoButton onClick={() => void copyOutput(generation.output ?? '')}>
              <IconCopy className="h-4 w-4" />
              복사
            </GeoButton>
          ) : null}
          {isReviewable(generation.status) ? (
            <>
              <GeoButton
                variant="danger"
                disabled={reviewing}
                onClick={() => void review(generation, 'reject')}
              >
                <IconX className="h-4 w-4" />
                거부
              </GeoButton>
              <GeoButton
                variant="primary"
                disabled={reviewing}
                onClick={() => void review(generation, 'approve')}
              >
                <IconCheck className="h-4 w-4" />
                {reviewing ? '처리 중...' : '승인'}
              </GeoButton>
            </>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {notice ? (
        <NoticeBanner tone={notice.tone}>{notice.text}</NoticeBanner>
      ) : null}

      <SectionCard
        title="AI 글쓰기 상태"
        description="서버에 설정된 AI 제공자·모델과 월 토큰 사용량입니다. API 키는 서버 환경변수로만 관리합니다."
        actions={
          <GeoButton onClick={() => void loadStatus()} disabled={statusLoading}>
            <IconRotateCcw className="h-4 w-4" />
            새로고침
          </GeoButton>
        }
      >
        <AsyncBlock
          loading={statusLoading}
          loadingLabel="AI 상태를 불러오는 중..."
          error={statusError}
          onRetry={() => void loadStatus()}
          isEmpty={!configured}
          emptyContent={
            <NoticeBanner tone="warning">
              <p className="font-semibold">AI가 아직 설정되지 않았습니다.</p>
              <p className="mt-1 text-sm">
                서버 환경변수에 AI 제공자 API 키와 모델을 설정한 뒤 다시
                확인하세요. 설정 전에는 가짜 결과를 만들지 않으며 생성 요청도
                비활성화됩니다.
              </p>
            </NoticeBanner>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-center">
                <p className="text-xs font-medium text-slate-500">제공자</p>
                <p
                  className="mt-1 truncate text-base font-bold text-slate-900"
                  title={status?.provider ?? undefined}
                >
                  {status?.provider ?? '-'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-center">
                <p className="text-xs font-medium text-slate-500">모델</p>
                <p
                  className="mt-1 truncate text-base font-bold text-slate-900"
                  title={status?.model ?? undefined}
                >
                  {status?.model ?? '-'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-center">
                <p className="text-xs font-medium text-slate-500">
                  월 토큰 사용량
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {formatNumber(status?.monthlyTokensUsed)}
                  {status?.monthlyTokenLimit == null
                    ? ''
                    : ` / ${formatNumber(status.monthlyTokenLimit)}`}
                </p>
              </div>
            </div>
            {usagePercent == null ? null : (
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                  <span>월 한도 사용률</span>
                  <span
                    className={cn(
                      'font-semibold',
                      usagePercent >= 90 ? 'text-rose-600' : 'text-slate-700',
                    )}
                  >
                    {usagePercent}%
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-slate-100"
                  aria-hidden
                >
                  <div
                    className={cn(
                      'h-full rounded-full',
                      usagePercent >= 90 ? 'bg-rose-500' : 'bg-blue-500',
                    )}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
                {usagePercent >= 100 ? (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    월 토큰 한도에 도달했습니다. 다음 달까지 생성이 제한될 수
                    있습니다.
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </AsyncBlock>
      </SectionCard>

      <SectionCard
        title="AI 생성 요청"
        description="생성 결과는 자동 반영되지 않습니다. 검토 후 승인한 결과만 사용하세요."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <GeoDropdown
            label="작업 종류"
            value={task}
            options={TASK_OPTIONS}
            onChange={setTask}
            disabled={!configured}
            required
          />
          <TextField
            label="콘텐츠 ID (선택)"
            value={contentId}
            onChange={setContentId}
            placeholder="연결할 콘텐츠 ID"
          />
        </div>
        {selectedTask ? (
          <p className="mt-2 text-xs text-slate-500">
            {selectedTask.description}
          </p>
        ) : null}
        <label className="mt-3 flex flex-col gap-0.5 text-xs">
          <span className="font-medium text-slate-600">지시문 (프롬프트)</span>
          <textarea
            className={cn(FILTER_CONTROL_CLASS, 'min-h-20 resize-y')}
            value={prompt}
            disabled={!configured}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="예: 핵심 조건을 근거 수치와 함께 3줄로 요약해 주세요."
          />
        </label>
        <label className="mt-3 flex flex-col gap-0.5 text-xs">
          <span className="font-medium text-slate-600">원문</span>
          <textarea
            className={cn(FILTER_CONTROL_CLASS, 'min-h-32 resize-y')}
            value={sourceText}
            disabled={!configured}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="요약·FAQ·다듬기의 대상이 되는 본문을 붙여넣으세요."
          />
        </label>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-400">
            {configured
              ? '수치·조건은 원문 근거를 유지하도록 지시문에 명시하세요.'
              : 'AI 설정 후 생성할 수 있습니다.'}
          </p>
          <GeoButton
            variant="primary"
            onClick={() => void generate()}
            disabled={!configured || generating}
          >
            {generating ? '생성 중...' : '생성 요청'}
          </GeoButton>
        </div>
        {latest ? (
          <div className="mt-4">
            <h4 className="mb-2 text-sm font-semibold text-slate-800">
              방금 생성한 결과
            </h4>
            {renderGeneration(latest)}
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="생성 이력"
        description="콘텐츠 ID를 입력하면 해당 콘텐츠의 생성 이력만 봅니다."
        actions={
          <GeoButton
            onClick={() => void loadGenerations(contentId)}
            disabled={generationsLoading}
          >
            <IconRotateCcw className="h-4 w-4" />
            새로고침
          </GeoButton>
        }
      >
        <AsyncBlock
          loading={generationsLoading}
          loadingLabel="생성 이력을 불러오는 중..."
          error={generationsError}
          onRetry={() => void loadGenerations(contentId)}
          isEmpty={generations.length === 0}
          emptyTitle="생성 이력이 없습니다"
          emptyDescription="위에서 첫 AI 생성을 요청하세요."
        >
          <div className="space-y-3">
            {generationPaging.pageItems.map((g) => renderGeneration(g))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600" aria-live="polite">
              총{' '}
              <span className="font-semibold text-slate-800">
                {generationPaging.total}
              </span>
              건
            </p>
            <PaginationNumberBar
              variant="toolbar"
              page={generationPaging.page}
              totalPages={generationPaging.totalPages}
              total={generationPaging.total}
              onPageChange={generationPaging.setPage}
            />
          </div>
        </AsyncBlock>
      </SectionCard>
    </div>
  );
}
