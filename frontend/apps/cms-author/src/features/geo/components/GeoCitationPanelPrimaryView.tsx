'use client';


import { TextField } from '@/shared/components/FilterControls';
import { PaginationNumberBar } from '@/shared/components/ListPaging';
import { IconPencil, IconPlus, IconRotateCcw, IconTrash, IconX } from '@/shared/components/ui-icons';

import { engineLabel, formatNumber, formatRate, ratePercent } from '../lib/geo-logic';
import { DAYS_OPTIONS, EMPTY_QUERY_FORM,ENGINE_FILTER_OPTIONS, ENGINE_OPTIONS } from './geo-citation-panel-helpers';
import { AsyncBlock, GeoButton, GeoDropdown, GeoToggle, NoticeBanner, SectionCard } from './geo-ui';
import { useGeoCitationPanelModel } from './useGeoCitationPanelModel';

import { cn } from '@sunset/ui';

type GeoCitationPanelPrimaryViewProps = Readonly<{ model: ReturnType<typeof useGeoCitationPanelModel> }>;

export function GeoCitationPanelPrimaryView({ model }: GeoCitationPanelPrimaryViewProps) {
  const { notice, days, setDays, dashboard, dashboardLoading, dashboardError, queries, queriesLoading, queriesError, queryKeyword, setQueryKeyword, queryEngineFilter, setQueryEngineFilter, queryForm, setQueryForm, editingQueryId, setEditingQueryId, querySaving, loadDashboard, loadQueries, visibleQueries, queryPaging, saveQuery, editQuery, deleteQuery, querySaveLabel, maxDayChecks } = model;
  return (
    <>
      {notice ? (
        <NoticeBanner tone={notice.tone}>{notice.text}</NoticeBanner>
      ) : null}

      <SectionCard
        title="AI 인용률 대시보드"
        description="질의 세트를 AI 엔진에 물었을 때 우리 콘텐츠가 인용된 비율입니다."
        actions={
          <div className="w-36">
            <GeoDropdown
              label="기간"
              value={days}
              options={DAYS_OPTIONS}
              onChange={setDays}
            />
          </div>
        }
      >
        <AsyncBlock
          loading={dashboardLoading}
          loadingLabel="인용 대시보드를 불러오는 중..."
          error={dashboardError}
          onRetry={() => void loadDashboard(days)}
          isEmpty={dashboard == null || dashboard.totalChecks === 0}
          emptyTitle="아직 인용 점검 기록이 없습니다"
          emptyDescription="질의 세트를 등록하고 인용 기록을 남기거나 CSV로 가져오면 인용률이 표시됩니다."
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  label: '전체 점검',
                  value: `${formatNumber(dashboard?.totalChecks)}건`,
                },
                {
                  label: '인용 횟수',
                  value: `${formatNumber(dashboard?.totalCitations)}건`,
                },
                {
                  label: '인용률',
                  value: formatRate(dashboard?.citationRate ?? 0),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-center"
                >
                  <p className="text-xs font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <h4 className="mb-2 text-sm font-semibold text-slate-800">
                  엔진별 인용률
                </h4>
                {(dashboard?.byEngine.length ?? 0) === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    엔진별 데이터가 없습니다.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {(dashboard?.byEngine ?? []).map((row) => (
                      <li
                        key={row.engine}
                        className="grid grid-cols-[110px_1fr_120px] items-center gap-2 text-sm"
                      >
                        <span
                          className="truncate font-medium text-slate-700"
                          title={engineLabel(row.engine)}
                        >
                          {engineLabel(row.engine)}
                        </span>
                        <span
                          className="h-2 overflow-hidden rounded-full bg-slate-100"
                          aria-hidden
                        >
                          <span
                            className="block h-full rounded-full bg-blue-500"
                            style={{ width: `${ratePercent(row.rate)}%` }}
                          />
                        </span>
                        <span className="text-right text-xs text-slate-500">
                          {formatRate(row.rate)} ({formatNumber(row.citations)}/
                          {formatNumber(row.checks)})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4 className="mb-2 text-sm font-semibold text-slate-800">
                  일자별 점검·인용
                </h4>
                {(dashboard?.byDay.length ?? 0) === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    일자별 데이터가 없습니다.
                  </p>
                ) : (
                  <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {(dashboard?.byDay ?? []).map((row) => (
                      <li
                        key={row.date}
                        className="grid grid-cols-[96px_1fr_120px] items-center gap-2 text-sm"
                      >
                        <span className="text-xs text-slate-500">
                          {row.date}
                        </span>
                        <span
                          className="relative h-2 overflow-hidden rounded-full bg-slate-100"
                          aria-hidden
                        >
                          <span
                            className="absolute inset-y-0 left-0 rounded-full bg-slate-300"
                            style={{
                              width: `${(row.checks / maxDayChecks) * 100}%`,
                            }}
                          />
                          <span
                            className="absolute inset-y-0 left-0 rounded-full bg-emerald-500"
                            style={{
                              width: `${(row.citations / maxDayChecks) * 100}%`,
                            }}
                          />
                        </span>
                        <span className="text-right text-xs text-slate-500">
                          {formatRate(row.rate)} ({formatNumber(row.citations)}/
                          {formatNumber(row.checks)})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </AsyncBlock>
      </SectionCard>

      <SectionCard
        title="질의 세트"
        description="AI 엔진에 주기적으로 물어볼 질의입니다. 콘텐츠를 연결하면 해당 콘텐츠 인용 여부를 추적합니다."
        actions={
          <GeoButton
            onClick={() => void loadQueries()}
            disabled={queriesLoading}
          >
            <IconRotateCcw className="h-4 w-4" />
            새로고침
          </GeoButton>
        }
      >
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="검색 (질의 문구)"
            value={queryKeyword}
            onChange={setQueryKeyword}
            placeholder="질의 문구"
          />
          <GeoDropdown
            label="엔진"
            value={queryEngineFilter}
            options={ENGINE_FILTER_OPTIONS}
            onChange={setQueryEngineFilter}
          />
        </div>

        <AsyncBlock
          loading={queriesLoading}
          loadingLabel="질의 세트를 불러오는 중..."
          error={queriesError}
          onRetry={() => void loadQueries()}
          isEmpty={visibleQueries.length === 0}
          emptyTitle={
            queries.length === 0
              ? '등록된 질의 세트가 없습니다'
              : '조건에 맞는 질의가 없습니다'
          }
          emptyDescription="아래 폼에서 첫 질의를 등록하세요."
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="w-32 px-2 py-2 font-medium">엔진</th>
                  <th className="px-2 py-2 font-medium">질의 문구</th>
                  <th className="w-24 px-2 py-2 font-medium">콘텐츠 ID</th>
                  <th className="w-20 px-2 py-2 text-center font-medium">
                    활성
                  </th>
                  <th className="w-28 px-2 py-2 text-right font-medium">
                    관리
                  </th>
                </tr>
              </thead>
              <tbody>
                {queryPaging.pageItems.map((q) => (
                  <tr
                    key={q.id}
                    className={cn(
                      'border-b border-slate-100',
                      editingQueryId === q.id && 'bg-blue-50',
                    )}
                  >
                    <td className="px-2 py-2 font-medium text-slate-700">
                      {engineLabel(q.engine)}
                    </td>
                    <td className="px-2 py-2 text-slate-800">{q.queryText}</td>
                    <td className="px-2 py-2 text-slate-500">
                      {q.contentId ?? '-'}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold',
                          q.active
                            ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-500',
                        )}
                      >
                        {q.active ? '활성' : '비활성'}
                      </span>
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end gap-1">
                        <GeoButton onClick={() => editQuery(q)}>
                          <IconPencil className="h-4 w-4" />
                          수정
                        </GeoButton>
                        <GeoButton
                          variant="danger"
                          onClick={() => void deleteQuery(q)}
                        >
                          <IconTrash className="h-4 w-4" />
                          삭제
                        </GeoButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600" aria-live="polite">
              총{' '}
              <span className="font-semibold text-slate-800">
                {queryPaging.total}
              </span>
              건
            </p>
            <PaginationNumberBar
              variant="toolbar"
              page={queryPaging.page}
              totalPages={queryPaging.totalPages}
              total={queryPaging.total}
              onPageChange={queryPaging.setPage}
            />
          </div>
        </AsyncBlock>

        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <h4 className="mb-2 text-sm font-semibold text-slate-800">
            {editingQueryId == null
              ? '질의 세트 등록'
              : `질의 세트 수정 (ID ${editingQueryId})`}
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <GeoDropdown
              label="엔진"
              value={queryForm.engine}
              options={ENGINE_OPTIONS}
              onChange={(v) => setQueryForm((prev) => ({ ...prev, engine: v }))}
              required
            />
            <div className="sm:col-span-2">
              <TextField
                label="질의 문구"
                value={queryForm.queryText}
                onChange={(v) =>
                  setQueryForm((prev) => ({ ...prev, queryText: v }))
                }
                placeholder="예: 제품 설치 방법"
                required
              />
            </div>
            <TextField
              label="콘텐츠 ID (선택)"
              value={queryForm.contentId}
              onChange={(v) =>
                setQueryForm((prev) => ({ ...prev, contentId: v }))
              }
              placeholder="예: 123"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <GeoToggle
              label="활성"
              checked={queryForm.active}
              onChange={(checked) =>
                setQueryForm((prev) => ({ ...prev, active: checked }))
              }
            />
            <div className="flex gap-2">
              {editingQueryId == null ? null : (
                <GeoButton
                  onClick={() => {
                    setEditingQueryId(null);
                    setQueryForm(EMPTY_QUERY_FORM);
                  }}
                >
                  <IconX className="h-4 w-4" />
                  취소
                </GeoButton>
              )}
              <GeoButton
                variant="primary"
                onClick={() => void saveQuery()}
                disabled={querySaving}
              >
                <IconPlus className="h-4 w-4" />
                {querySaveLabel}
              </GeoButton>
            </div>
          </div>
        </div>
      </SectionCard>

    </>
  );
}
