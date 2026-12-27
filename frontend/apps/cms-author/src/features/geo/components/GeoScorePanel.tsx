'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { TextField } from '@/shared/components/FilterControls';
import { PaginationNumberBar } from '@/shared/components/ListPaging';
import { IconCopy, IconRotateCcw } from '@/shared/components/ui-icons';
import { useClientPagination } from '@/shared/hooks/useClientPagination';

import {
  distinctGrades,
  filterScores,
  formatDateTime,
  GRADE_BAR_CLASS,
  GRADE_TONE_CLASS,
  gradeTone,
  prettyJsonLd,
  scorePercent,
  severityTone,
} from '../lib/geo-logic';
import { geoApi } from '../services/geo-api';
import type {
  GeoJsonLdResult,
  GeoScoreHistoryEntry,
  GeoScoreResult,
  GeoScoreSummary,
  PublishReadiness,
} from '../types';
import {
  AsyncBlock,
  EmptyState,
  GeoButton,
  GeoDropdown,
  LoadingState,
  NoticeBanner,
  SectionCard,
} from './geo-ui';

import { cn } from '@sunset/ui';

type SortKey = 'score-desc' | 'score-asc' | 'recent';

const SORT_OPTIONS: readonly { value: SortKey; label: string }[] = [
  { value: 'score-desc', label: '점수 높은 순' },
  { value: 'score-asc', label: '점수 낮은 순' },
  { value: 'recent', label: '최근 평가 순' },
];

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message.length > 0 ? e.message : fallback;
}

function GradeBadge({
  grade,
  percent,
}: Readonly<{ grade: string; percent: number }>) {
  return (
    <span
      className={cn(
        'inline-flex min-w-10 items-center justify-center rounded-full border px-2 py-0.5 text-xs font-bold',
        GRADE_TONE_CLASS[gradeTone(grade, percent)],
      )}
    >
      {grade || '-'}
    </span>
  );
}

function ScoreBar({
  percent,
  grade,
}: Readonly<{ percent: number; grade: string }>) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      aria-hidden
    >
      <div
        className={cn(
          'h-full rounded-full transition-all',
          GRADE_BAR_CLASS[gradeTone(grade, percent)],
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

type DetailState = Readonly<{
  score: GeoScoreResult | null;
  history: readonly GeoScoreHistoryEntry[];
  jsonLd: GeoJsonLdResult | null;
  readiness: PublishReadiness | null;
  errors: readonly string[];
}>;

const EMPTY_DETAIL: DetailState = {
  score: null,
  history: [],
  jsonLd: null,
  readiness: null,
  errors: [],
};

export function GeoScorePanel() {
  const [scores, setScores] = useState<readonly GeoScoreSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sort, setSort] = useState<SortKey>('score-desc');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DetailState>(EMPTY_DETAIL);
  const [detailLoading, setDetailLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [manualContentId, setManualContentId] = useState('');

  const loadScores = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const data = await geoApi.listScores(50);
      setScores(Array.isArray(data) ? data : []);
    } catch (e) {
      setListError(errorMessage(e, 'GEO 점수 목록을 불러오지 못했습니다.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadScores();
  }, [loadScores]);

  const loadDetail = useCallback(async (contentId: number) => {
    setDetailLoading(true);
    const [score, history, jsonLd, readiness] = await Promise.allSettled([
      geoApi.getScore(contentId),
      geoApi.getScoreHistory(contentId, 20),
      geoApi.getJsonLd(contentId),
      geoApi.getPublishReadiness(contentId),
    ]);
    const errors: string[] = [];
    if (score.status === 'rejected')
      errors.push(
        `점수 상세: ${errorMessage(score.reason, '불러오지 못했습니다.')}`,
      );
    if (history.status === 'rejected')
      errors.push(
        `점수 이력: ${errorMessage(history.reason, '불러오지 못했습니다.')}`,
      );
    if (jsonLd.status === 'rejected')
      errors.push(
        `JSON-LD: ${errorMessage(jsonLd.reason, '불러오지 못했습니다.')}`,
      );
    if (readiness.status === 'rejected') {
      errors.push(
        `배포 준비 상태: ${errorMessage(readiness.reason, '불러오지 못했습니다.')}`,
      );
    }
    setDetail({
      score: score.status === 'fulfilled' ? score.value : null,
      history:
        history.status === 'fulfilled' && Array.isArray(history.value)
          ? history.value
          : [],
      jsonLd: jsonLd.status === 'fulfilled' ? jsonLd.value : null,
      readiness: readiness.status === 'fulfilled' ? readiness.value : null,
      errors,
    });
    setDetailLoading(false);
  }, []);

  const selectContent = useCallback(
    (contentId: number) => {
      setSelectedId(contentId);
      setNotice(null);
      void loadDetail(contentId);
    },
    [loadDetail],
  );

  const evaluate = useCallback(async () => {
    if (selectedId == null) return;
    setEvaluating(true);
    setNotice(null);
    try {
      const result = await geoApi.evaluateScore(selectedId);
      setDetail((prev) => ({ ...prev, score: result }));
      setNotice({
        tone: 'success',
        text: `재평가 완료: ${result.totalScore}/${result.maxScore}점 (${result.grade})`,
      });
      await Promise.all([loadScores(), loadDetail(selectedId)]);
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, '재평가에 실패했습니다.'),
      });
    } finally {
      setEvaluating(false);
    }
  }, [selectedId, loadScores, loadDetail]);

  const visibleScores = useMemo(
    () => filterScores(scores, keyword, gradeFilter, sort),
    [scores, keyword, gradeFilter, sort],
  );
  const scorePaging = useClientPagination(visibleScores, 10);
  const gradeOptions = useMemo(
    () => [
      { value: '', label: '전체 등급' },
      ...distinctGrades(scores).map((g) => ({ value: g, label: `${g} 등급` })),
    ],
    [scores],
  );
  const selectedSummary =
    scores.find((s) => s.contentId === selectedId) ?? null;

  const openManualContent = () => {
    const id = Number.parseInt(manualContentId.trim(), 10);
    if (!Number.isInteger(id) || id <= 0) {
      setNotice({ tone: 'error', text: '콘텐츠 ID는 양의 정수여야 합니다.' });
      return;
    }
    selectContent(id);
  };

  const copyJsonLd = async () => {
    if (detail.jsonLd == null) return;
    try {
      await navigator.clipboard.writeText(prettyJsonLd(detail.jsonLd.jsonLd));
      setNotice({
        tone: 'success',
        text: 'JSON-LD를 클립보드에 복사했습니다.',
      });
    } catch {
      setNotice({
        tone: 'error',
        text: '복사에 실패했습니다. 브라우저 권한을 확인하세요.',
      });
    }
  };

  return (
    <div className="space-y-4">
      {notice ? (
        <NoticeBanner tone={notice.tone}>{notice.text}</NoticeBanner>
      ) : null}

      <SectionCard
        title="콘텐츠별 GEO 점수"
        description="AI 답변 인용에 유리한 구조인지 항목별로 평가한 결과입니다. 행을 선택하면 상세·JSON-LD·배포 준비 상태를 봅니다."
        actions={
          <GeoButton onClick={() => void loadScores()} disabled={loading}>
            <IconRotateCcw className="h-4 w-4" />
            새로고침
          </GeoButton>
        }
      >
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TextField
            label="검색 (제목·콘텐츠 ID)"
            value={keyword}
            onChange={setKeyword}
            placeholder="제목 또는 ID"
          />
          <GeoDropdown
            label="등급"
            value={gradeFilter}
            options={gradeOptions}
            onChange={setGradeFilter}
          />
          <GeoDropdown
            label="정렬"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(v) => setSort(v as SortKey)}
          />
        </div>

        <AsyncBlock
          loading={loading}
          loadingLabel="GEO 점수 목록을 불러오는 중..."
          error={listError}
          onRetry={() => void loadScores()}
          isEmpty={visibleScores.length === 0}
          emptyTitle={
            scores.length === 0
              ? '평가된 콘텐츠가 없습니다'
              : '조건에 맞는 콘텐츠가 없습니다'
          }
          emptyDescription={
            scores.length === 0
              ? '아래에서 콘텐츠 ID를 직접 입력해 첫 평가를 실행할 수 있습니다.'
              : '검색어 또는 등급 필터를 바꿔 보세요.'
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[430px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="px-2 py-2 font-medium">콘텐츠</th>
                  <th className="w-20 px-2 py-2 text-center font-medium">
                    등급
                  </th>
                  <th className="w-32 px-2 py-2 font-medium sm:w-44">점수</th>
                  <th className="w-28 px-2 py-2 font-medium sm:w-36">
                    평가 시각
                  </th>
                </tr>
              </thead>
              <tbody>
                {scorePaging.pageItems.map((s) => {
                  const percent = scorePercent(s.totalScore, s.maxScore);
                  const selected = s.contentId === selectedId;
                  return (
                    <tr
                      key={s.contentId}
                      className={cn(
                        'cursor-pointer border-b border-slate-100 hover:bg-slate-50',
                        selected && 'bg-blue-50 hover:bg-blue-50',
                      )}
                      onClick={() => selectContent(s.contentId)}
                    >
                      <td className="px-2 py-2">
                        <span className="block max-w-[180px] truncate font-medium text-slate-800 sm:max-w-[420px]">
                          {s.title}
                        </span>
                        <span className="text-xs text-slate-400">
                          ID {s.contentId}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <GradeBadge grade={s.grade} percent={percent} />
                      </td>
                      <td className="px-2 py-2">
                        <span className="mb-1 block text-xs text-slate-600">
                          {s.totalScore}/{s.maxScore}점 ({percent}%)
                        </span>
                        <ScoreBar percent={percent} grade={s.grade} />
                      </td>
                      <td className="px-2 py-2 text-xs text-slate-500">
                        {formatDateTime(s.evaluatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600" aria-live="polite">
              총{' '}
              <span className="font-semibold text-slate-800">
                {scorePaging.total}
              </span>
              건
            </p>
            <PaginationNumberBar
              variant="toolbar"
              page={scorePaging.page}
              totalPages={scorePaging.totalPages}
              total={scorePaging.total}
              onPageChange={scorePaging.setPage}
            />
          </div>
        </AsyncBlock>

        <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
          <div className="w-48">
            <TextField
              label="콘텐츠 ID 직접 조회"
              value={manualContentId}
              onChange={setManualContentId}
              placeholder="예: 123"
            />
          </div>
          <GeoButton variant="primary" onClick={openManualContent}>
            조회·평가
          </GeoButton>
          <p className="text-xs text-slate-400">
            목록에 없는 콘텐츠도 ID로 상세를 열고 재평가할 수 있습니다.
          </p>
        </div>
      </SectionCard>

      {selectedId == null ? null : (
        <SectionCard
          title={`콘텐츠 상세 (ID ${selectedId}${selectedSummary ? ` · ${selectedSummary.title}` : ''})`}
          actions={
            <GeoButton
              variant="primary"
              onClick={() => void evaluate()}
              disabled={evaluating || detailLoading}
            >
              <IconRotateCcw
                className={cn('h-4 w-4', evaluating && 'animate-spin')}
              />
              {evaluating ? '재평가 중...' : '재평가'}
            </GeoButton>
          }
        >
          {detailLoading ? (
            <LoadingState label="상세를 불러오는 중..." />
          ) : (
            <div className="space-y-4">
              {detail.errors.length > 0 ? (
                <NoticeBanner tone="warning">
                  <ul className="list-disc space-y-0.5 pl-4">
                    {detail.errors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </NoticeBanner>
              ) : null}

              {detail.score ? (
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <GradeBadge
                      grade={detail.score.grade}
                      percent={scorePercent(
                        detail.score.totalScore,
                        detail.score.maxScore,
                      )}
                    />
                    <span className="text-lg font-bold text-slate-900">
                      {detail.score.totalScore}/{detail.score.maxScore}점
                    </span>
                    <span className="text-xs text-slate-500">
                      {scorePercent(
                        detail.score.totalScore,
                        detail.score.maxScore,
                      )}
                      % · 평가 {formatDateTime(detail.score.evaluatedAt)}
                    </span>
                  </div>
                  {detail.score.items.length === 0 ? (
                    <EmptyState
                      title="항목별 점수가 없습니다"
                      description="재평가를 실행하면 항목별 근거와 가이드가 채워집니다."
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {detail.score.items.map((item) => {
                        const percent = scorePercent(item.score, item.maxScore);
                        return (
                          <li
                            key={item.key}
                            className="grid grid-cols-1 gap-2 px-3 py-3 md:grid-cols-[180px_1fr]"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-800">
                                {item.label}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {item.score}/{item.maxScore}점 ({percent}%)
                              </p>
                              <div className="mt-1.5">
                                <ScoreBar
                                  percent={percent}
                                  grade={detail.score?.grade ?? ''}
                                />
                              </div>
                            </div>
                            <div className="space-y-1 text-sm">
                              {item.evidence ? (
                                <p className="text-slate-700">
                                  <span className="mr-1 font-semibold text-slate-500">
                                    근거
                                  </span>
                                  {item.evidence}
                                </p>
                              ) : null}
                              {item.guidance ? (
                                <p className="text-slate-600">
                                  <span className="mr-1 font-semibold text-blue-600">
                                    개선 가이드
                                  </span>
                                  {item.guidance}
                                </p>
                              ) : null}
                              {!item.evidence && !item.guidance ? (
                                <p className="text-xs text-slate-400">
                                  근거·가이드가 제공되지 않았습니다.
                                </p>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <EmptyState
                  title="아직 평가 결과가 없습니다"
                  description="재평가 버튼을 눌러 첫 GEO 점수를 산출하세요."
                />
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <h4 className="mb-2 text-sm font-semibold text-slate-800">
                    점수 이력
                  </h4>
                  {detail.history.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      이력이 없습니다.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {detail.history.map((h, i) => (
                        <li
                          key={`${h.evaluatedAt ?? ''}-${i}`}
                          className="flex items-center justify-between gap-2 py-1.5 text-sm"
                        >
                          <span className="text-xs text-slate-500">
                            {formatDateTime(h.evaluatedAt)}
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="text-slate-700">
                              {h.totalScore}/{h.maxScore}점
                            </span>
                            <GradeBadge
                              grade={h.grade}
                              percent={scorePercent(h.totalScore, h.maxScore)}
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <h4 className="mb-2 text-sm font-semibold text-slate-800">
                    배포 준비 상태
                  </h4>
                  {detail.readiness == null ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      상태를 불러오지 못했습니다.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-bold',
                            detail.readiness.ready
                              ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                              : 'border-rose-200 bg-rose-100 text-rose-800',
                          )}
                        >
                          {detail.readiness.ready ? '배포 가능' : '배포 불가'}
                        </span>
                        {detail.readiness.mode ? (
                          <span className="text-xs text-slate-500">
                            모드: {detail.readiness.mode}
                          </span>
                        ) : null}
                      </div>
                      {detail.readiness.issues.length === 0 ? (
                        <p className="text-sm text-slate-600">
                          위반 이슈가 없습니다.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {detail.readiness.issues.map((issue, i) => {
                            const tone = severityTone(issue.severity);
                            return (
                              <li
                                key={`${issue.code}-${i}`}
                                className={cn(
                                  'rounded-md border px-2 py-1.5 text-sm',
                                  tone === 'error' &&
                                    'border-rose-200 bg-rose-50 text-rose-800',
                                  tone === 'warning' &&
                                    'border-amber-200 bg-amber-50 text-amber-800',
                                  tone === 'info' &&
                                    'border-slate-200 bg-slate-50 text-slate-700',
                                )}
                              >
                                <span className="mr-1 font-mono text-xs font-semibold">
                                  {issue.code}
                                </span>
                                {issue.message}
                                <span className="ml-1 text-xs opacity-70">
                                  ({issue.severity})
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-800">
                    JSON-LD 미리보기
                    {detail.jsonLd ? (
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {detail.jsonLd.schemaType} ·{' '}
                        <span
                          className={
                            detail.jsonLd.valid
                              ? 'font-semibold text-emerald-600'
                              : 'font-semibold text-rose-600'
                          }
                        >
                          {detail.jsonLd.valid ? '유효' : '유효하지 않음'}
                        </span>
                      </span>
                    ) : null}
                  </h4>
                  <GeoButton
                    onClick={() => void copyJsonLd()}
                    disabled={detail.jsonLd == null}
                  >
                    <IconCopy className="h-4 w-4" />
                    복사
                  </GeoButton>
                </div>
                {detail.jsonLd == null ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    JSON-LD를 불러오지 못했습니다.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {detail.jsonLd.warnings.length > 0 ? (
                      <NoticeBanner tone="warning">
                        <ul className="list-disc space-y-0.5 pl-4">
                          {detail.jsonLd.warnings.map((w, i) => (
                            <li key={`${w.code}-${i}`}>
                              <span className="mr-1 font-mono text-xs font-semibold">
                                {w.code}
                              </span>
                              {w.message}
                            </li>
                          ))}
                        </ul>
                      </NoticeBanner>
                    ) : null}
                    <pre className="max-h-96 overflow-auto rounded-md bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100">
                      {prettyJsonLd(detail.jsonLd.jsonLd)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
}
