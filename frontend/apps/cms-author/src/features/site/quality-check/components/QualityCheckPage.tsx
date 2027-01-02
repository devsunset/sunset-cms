'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

import {
  blockTypeLabel,
  filterIssues,
  groupIssuesByContent,
  ruleLabel,
  type SeverityFilter,
} from '@/features/site/quality-check/lib/quality-check';
import {
  fetchLatestQualityCheck,
  runQualityCheck,
} from '@/features/site/quality-check/services/quality-check';
import type {
  QualityCheckRun,
  QualityCheckType,
} from '@/features/site/quality-check/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  IconChevronDown,
  IconChevronUp,
  IconPencil,
  IconRotateCcw,
  IconSearch,
} from '@/shared/components/UiIcons';

import {
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  LoadingState,
  PageTitle,
} from '@sunset/ui';

const TABS: readonly Readonly<{
  type: QualityCheckType;
  label: string;
  description: string;
  targetLabel: string;
}>[] = [
  {
    type: 'LINK',
    label: '링크 검사',
    description:
      '발행 콘텐츠 본문의 내부·외부 링크와 이미지 자산을 실제로 확인해 깨진 링크를 콘텐츠별로 보여줍니다.',
    targetLabel: '검사한 링크',
  },
  {
    type: 'ACCESSIBILITY',
    label: '접근성 점검',
    description:
      '발행 콘텐츠 블록 기준으로 대체 텍스트, 제목 순서, 링크 문구, 색 대비 등을 점검합니다.',
    targetLabel: '점검한 블록',
  },
];

type TabState = Readonly<{
  run: QualityCheckRun | null;
  loaded: boolean;
  loading: boolean;
  error: string | null;
}>;

const INITIAL_TAB_STATE: TabState = {
  run: null,
  loaded: false,
  loading: false,
  error: null,
};

export function QualityCheckPage() {
  const { session } = useRbacSession();
  const canRun = canPermission(session, 'SITE_QUALITY_CHECK', 'UPDATE');
  const [activeTab, setActiveTab] = useState<QualityCheckType>('LINK');
  const [tabStates, setTabStates] = useState<
    Record<QualityCheckType, TabState>
  >({ LINK: INITIAL_TAB_STATE, ACCESSIBILITY: INITIAL_TAB_STATE });
  const [includeExternal, setIncludeExternal] = useState(true);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [severity, setSeverity] = useState<SeverityFilter>('ALL');
  const [keyword, setKeyword] = useState('');
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());

  const tab = TABS.find((item) => item.type === activeTab) ?? TABS[0];
  // eslint-disable-next-line security/detect-object-injection -- activeTab은 고정 유니온 타입이다.
  const state = tabStates[activeTab];

  const load = useCallback(async (checkType: QualityCheckType) => {
    setTabStates((previous) => ({
      ...previous,
      // eslint-disable-next-line security/detect-object-injection -- checkType은 고정 유니온 타입이다.
      [checkType]: { ...previous[checkType], loading: true, error: null },
    }));
    try {
      const run = await fetchLatestQualityCheck(checkType);
      setTabStates((previous) => ({
        ...previous,
        [checkType]: { run, loaded: true, loading: false, error: null },
      }));
    } catch (error) {
      setTabStates((previous) => ({
        ...previous,
        [checkType]: {
          // eslint-disable-next-line security/detect-object-injection -- checkType은 고정 유니온 타입이다.
          ...previous[checkType],
          loaded: true,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : '점검 결과를 불러오지 못했습니다.',
        },
      }));
    }
  }, []);

  useEffect(() => {
    if (!state.loaded && !state.loading) {
      void load(activeTab);
    }
  }, [activeTab, load, state.loaded, state.loading]);

  const run = state.run;
  const filteredIssues = useMemo(
    () => filterIssues(run?.issues ?? [], severity, keyword),
    [run, severity, keyword],
  );
  const groups = useMemo(
    () => groupIssuesByContent(filteredIssues),
    [filteredIssues],
  );

  useEffect(() => {
    // 첫 콘텐츠 그룹은 기본으로 펼쳐 둔다.
    setExpanded((previous) => {
      if (previous.size > 0 || groups.length === 0) {
        return previous;
      }
      return new Set([groups[0].contentId]);
    });
  }, [groups]);

  const switchTab = (checkType: QualityCheckType) => {
    setActiveTab(checkType);
    setSeverity('ALL');
    setKeyword('');
    setExpanded(new Set());
    setRunError(null);
  };

  const executeRun = async () => {
    if (!canRun || running) {
      return;
    }
    setRunning(true);
    setRunError(null);
    try {
      const result = await runQualityCheck(activeTab, includeExternal);
      setTabStates((previous) => ({
        ...previous,
        [activeTab]: { run: result, loaded: true, loading: false, error: null },
      }));
      setExpanded(new Set());
    } catch (error) {
      setRunError(
        error instanceof Error
          ? error.message
          : '점검 실행에 실패했습니다. 잠시 뒤 다시 시도하세요.',
      );
    } finally {
      setRunning(false);
    }
  };

  const toggleGroup = (contentId: number) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(contentId)) {
        next.delete(contentId);
      } else {
        next.add(contentId);
      }
      return next;
    });
  };

  let runButtonLabel = `${tab.label} 실행`;
  if (running) {
    runButtonLabel =
      activeTab === 'LINK' && includeExternal
        ? '검사 중… 외부 링크 확인에 시간이 걸릴 수 있습니다'
        : '점검 중…';
  }
  let externalNote = '';
  if (activeTab === 'LINK' && run != null) {
    externalNote = run.includeExternal
      ? ' · 외부 링크 포함'
      : ' · 내부 링크만 검사';
  }

  const noIssueTitle =
    activeTab === 'LINK' ? '깨진 링크가 없습니다.' : '접근성 문제가 없습니다.';

  let issueSection = null;
  if (run != null && run.contentCount === 0) {
    issueSection = (
      <EmptyState
        title="점검할 발행 콘텐츠가 없습니다."
        description="콘텐츠를 발행한 뒤 다시 점검하세요."
      />
    );
  } else if (run != null && run.issueCount === 0) {
    issueSection = (
      <EmptyState
        title={noIssueTitle}
        description={`발행 콘텐츠 ${run.contentCount}건을 점검해 문제가 발견되지 않았습니다.`}
      />
    );
  } else if (run != null) {
    issueSection = (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="심각도 필터"
            className="border-border bg-muted grid grid-cols-3 gap-1 rounded-lg border p-1"
          >
            {(
              [
                ['ALL', `전체 ${run.issueCount}`],
                ['ERROR', `오류 ${run.errorCount}`],
                ['WARNING', `경고 ${run.warningCount}`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={severity === value}
                onClick={() => setSeverity(value)}
                className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors ${
                  severity === value
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <span className="sr-only">문제 검색</span>
            <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
            <input
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="콘텐츠 제목·경로·링크 주소로 검색"
              className="border-input bg-background text-foreground placeholder:text-muted-foreground focus:ring-ring/40 h-10 w-full rounded-lg border pr-3 pl-9 text-sm focus:ring-2 focus:outline-none"
            />
          </label>
          {severity !== 'ALL' || keyword ? (
            <button
              type="button"
              onClick={() => {
                setSeverity('ALL');
                setKeyword('');
              }}
              className="border-border bg-background text-foreground hover:bg-muted inline-flex h-10 items-center gap-1 rounded-lg border px-3 text-xs font-semibold"
            >
              <IconRotateCcw className="h-3.5 w-3.5" />
              필터 초기화
            </button>
          ) : null}
        </div>

        {groups.length === 0 ? (
          <EmptyState
            compact
            title="조건에 맞는 문제가 없습니다."
            description="심각도나 검색어를 바꿔 보세요."
          />
        ) : (
          <div className="space-y-3">
            {groups.map((group) => {
              const isExpanded = expanded.has(group.contentId);
              return (
                <section
                  key={group.contentId}
                  className="border-border bg-card overflow-hidden rounded-xl border"
                >
                  <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleGroup(group.contentId)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      {isExpanded ? (
                        <IconChevronUp className="text-muted-foreground h-4 w-4 shrink-0" />
                      ) : (
                        <IconChevronDown className="text-muted-foreground h-4 w-4 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="text-foreground block truncate text-sm font-semibold">
                          {group.contentTitle}
                        </span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {group.publicPath ?? '공개 경로 없음'}
                        </span>
                      </span>
                    </button>
                    {group.errorCount > 0 ? (
                      <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800">
                        오류 {group.errorCount}
                      </span>
                    ) : null}
                    {group.warningCount > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                        경고 {group.warningCount}
                      </span>
                    ) : null}
                    <Link
                      href={group.editPath}
                      className="border-border bg-background text-foreground hover:bg-muted inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-sm transition"
                    >
                      <IconPencil className="h-3.5 w-3.5" />
                      수정 화면으로 이동
                    </Link>
                  </div>
                  {isExpanded ? (
                    <ul className="divide-border border-border divide-y border-t">
                      {group.issues.map((issue) => (
                        <li key={issue.id} className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                issue.severity === 'ERROR'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-amber-500 text-white'
                              }`}
                            >
                              {issue.severity === 'ERROR' ? '오류' : '경고'}
                            </span>
                            <span className="text-foreground text-sm font-semibold">
                              {ruleLabel(issue.ruleCode)}
                            </span>
                            <span className="text-muted-foreground text-xs">
                              {blockTypeLabel(issue.blockType)} 블록
                              {issue.httpStatus
                                ? ` · HTTP ${issue.httpStatus}`
                                : ''}
                            </span>
                          </div>
                          {issue.target ? (
                            <p className="bg-muted text-foreground mt-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs break-all">
                              {issue.target}
                            </p>
                          ) : null}
                          <p className="text-foreground mt-1.5 text-sm">
                            {issue.detail}
                          </p>
                          <p className="text-muted-foreground mt-0.5 text-sm">
                            {issue.guidance}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              );
            })}
          </div>
        )}
      </>
    );
  }

  let body;
  if (state.loading && !state.loaded) {
    body = <LoadingState compact title="점검 결과를 불러오는 중…" />;
  } else if (state.error) {
    body = (
      <ErrorState
        compact
        title={state.error}
        description="네트워크와 서버 상태를 확인한 뒤 다시 시도하세요."
        onRetry={() => void load(activeTab)}
      />
    );
  } else if (run == null) {
    body = (
      <EmptyState
        title={`아직 ${tab.label}를 실행한 적이 없습니다.`}
        description={
          canRun
            ? '위 실행 버튼을 누르면 발행 콘텐츠 전체를 점검합니다.'
            : '실행 권한이 있는 운영자가 점검을 실행하면 결과가 여기에 표시됩니다.'
        }
      />
    );
  } else {
    body = (
      <>
        <section
          aria-label="점검 요약"
          className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
        >
          <SummaryCard label="점검 콘텐츠" value={run.contentCount} />
          <SummaryCard label={tab.targetLabel} value={run.targetCount} />
          <SummaryCard label="문제" value={run.issueCount} />
          <SummaryCard label="오류" value={run.errorCount} tone="error" />
          <SummaryCard label="경고" value={run.warningCount} tone="warning" />
          <SummaryCard label="검사 제외" value={run.skippedCount} />
        </section>
        <p className="text-muted-foreground text-xs">
          마지막 점검 {formatDateTimeDisplay(run.finishedAt ?? run.startedAt)}
          {run.createdBy ? ` · 실행자 ${run.createdBy}` : ''}
          {externalNote}
          {run.skippedCount > 0
            ? ` · 상한 초과 등으로 ${run.skippedCount}건은 검사하지 못했습니다.`
            : ''}
        </p>

        {issueSection}
      </>
    );
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="링크·접근성 점검"
        description="발행 콘텐츠의 깨진 링크와 접근성 문제를 콘텐츠별로 확인하고 바로 수정 화면으로 이동합니다."
      />

      <div
        role="tablist"
        aria-label="점검 종류"
        className="border-border bg-muted grid grid-cols-2 gap-1 rounded-xl border p-1"
      >
        {TABS.map((item) => (
          <button
            key={item.type}
            type="button"
            role="tab"
            aria-selected={activeTab === item.type}
            onClick={() => switchTab(item.type)}
            className={`h-10 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === item.type
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="border-border bg-card rounded-xl border p-4">
        <p className="text-muted-foreground text-sm">{tab.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {activeTab === 'LINK' ? (
            <label className="text-foreground flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeExternal}
                onChange={(event) => setIncludeExternal(event.target.checked)}
                className="accent-primary h-4 w-4"
              />
              외부 링크까지 확인
              <span className="text-muted-foreground text-xs">
                (끄면 내부 링크·자산만 빠르게 검사)
              </span>
            </label>
          ) : null}
          <div className="ml-auto flex items-center gap-3">
            {canRun ? null : (
              <span className="text-muted-foreground text-xs">
                실행 권한이 없어 결과 조회만 가능합니다.
              </span>
            )}
            <button
              type="button"
              disabled={!canRun || running}
              onClick={() => void executeRun()}
              className="bg-primary text-primary-foreground inline-flex h-10 min-w-[160px] items-center justify-center gap-1.5 rounded-lg px-5 text-sm font-semibold shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconSearch className="h-4 w-4" />
              {runButtonLabel}
            </button>
          </div>
        </div>
        {runError ? (
          <p role="alert" className="mt-3 text-sm font-medium text-rose-700">
            {runError}
          </p>
        ) : null}
      </section>

      {body}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: Readonly<{ label: string; value: number; tone?: 'error' | 'warning' }>) {
  let toneClass = 'text-foreground';
  if (tone === 'error' && value > 0) {
    toneClass = 'text-rose-700';
  } else if (tone === 'warning' && value > 0) {
    toneClass = 'text-amber-700';
  }
  return (
    <div className="border-border bg-card rounded-xl border px-4 py-3">
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${toneClass}`}>
        {value.toLocaleString('ko-KR')}
      </p>
    </div>
  );
}
