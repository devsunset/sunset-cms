'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  DatetimeLocalField,
  TextField,
} from '@/shared/components/FilterControls';
import { PaginationNumberBar } from '@/shared/components/ListPaging';
import {
  IconDownload,
  IconPencil,
  IconPlus,
  IconRotateCcw,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';
import { useClientPagination } from '@/shared/hooks/useClientPagination';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  CITATION_ENGINES,
  type CsvPreview,
  engineLabel,
  formatDateTime,
  formatNumber,
  formatRate,
  parseCsvPreview,
  ratePercent,
} from '../lib/geo-logic';
import { geoApi } from '../services/geo-api';
import type {
  CitationDashboard,
  CitationImportResult,
  CitationQuery,
  CitationRecord,
} from '../types';
import {
  AsyncBlock,
  GeoButton,
  GeoDropdown,
  GeoToggle,
  NoticeBanner,
  SectionCard,
} from './geo-ui';

import { cn } from '@sunset/ui';

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message.length > 0 ? e.message : fallback;
}

const ENGINE_OPTIONS = CITATION_ENGINES.map((e) => ({
  value: e.value,
  label: e.label,
}));
const ENGINE_FILTER_OPTIONS = [
  { value: '', label: '전체 엔진' },
  ...ENGINE_OPTIONS,
];
const DAYS_OPTIONS = [
  { value: '7', label: '최근 7일' },
  { value: '30', label: '최근 30일' },
  { value: '90', label: '최근 90일' },
];

type QueryForm = {
  engine: string;
  queryText: string;
  contentId: string;
  active: boolean;
};
const EMPTY_QUERY_FORM: QueryForm = {
  engine: 'CHATGPT',
  queryText: '',
  contentId: '',
  active: true,
};

type RecordForm = {
  engine: string;
  queryText: string;
  contentId: string;
  cited: boolean;
  citedUrl: string;
};
const EMPTY_RECORD_FORM: RecordForm = {
  engine: 'CHATGPT',
  queryText: '',
  contentId: '',
  cited: true,
  citedUrl: '',
};

function parseOptionalId(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;
  const id = Number.parseInt(trimmed, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function GeoCitationPanel() {
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  // 대시보드
  const [days, setDays] = useState('30');
  const [dashboard, setDashboard] = useState<CitationDashboard | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // 질의 세트
  const [queries, setQueries] = useState<readonly CitationQuery[]>([]);
  const [queriesLoading, setQueriesLoading] = useState(true);
  const [queriesError, setQueriesError] = useState<string | null>(null);
  const [queryKeyword, setQueryKeyword] = useState('');
  const [queryEngineFilter, setQueryEngineFilter] = useState('');
  const [queryForm, setQueryForm] = useState<QueryForm>(EMPTY_QUERY_FORM);
  const [editingQueryId, setEditingQueryId] = useState<number | null>(null);
  const [querySaving, setQuerySaving] = useState(false);

  // 인용 기록
  const [records, setRecords] = useState<readonly CitationRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [recordEngineFilter, setRecordEngineFilter] = useState('');
  const [recordFrom, setRecordFrom] = useState('');
  const [recordTo, setRecordTo] = useState('');
  const [recordForm, setRecordForm] = useState<RecordForm>(EMPTY_RECORD_FORM);
  const [recordSaving, setRecordSaving] = useState(false);

  // CSV 가져오기
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvName, setCsvName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState<CitationImportResult | null>(null);

  const loadDashboard = useCallback(async (daysValue: string) => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      setDashboard(
        await geoApi.getCitationDashboard(Number.parseInt(daysValue, 10)),
      );
    } catch (e) {
      setDashboardError(
        errorMessage(e, '인용 대시보드를 불러오지 못했습니다.'),
      );
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const loadQueries = useCallback(async () => {
    setQueriesLoading(true);
    setQueriesError(null);
    try {
      const data = await geoApi.listCitationQueries();
      setQueries(Array.isArray(data) ? data : []);
    } catch (e) {
      setQueriesError(errorMessage(e, '질의 세트를 불러오지 못했습니다.'));
    } finally {
      setQueriesLoading(false);
    }
  }, []);

  const loadRecords = useCallback(
    async (engine: string, from: string, to: string) => {
      setRecordsLoading(true);
      setRecordsError(null);
      try {
        const data = await geoApi.listCitations({
          engine: engine || undefined,
          from: from || undefined,
          to: to || undefined,
        });
        setRecords(Array.isArray(data) ? data : []);
      } catch (e) {
        setRecordsError(errorMessage(e, '인용 기록을 불러오지 못했습니다.'));
      } finally {
        setRecordsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadDashboard(days);
  }, [days, loadDashboard]);

  useEffect(() => {
    void loadQueries();
  }, [loadQueries]);

  useEffect(() => {
    void loadRecords(recordEngineFilter, recordFrom, recordTo);
  }, [recordEngineFilter, recordFrom, recordTo, loadRecords]);

  const refreshAll = useCallback(() => {
    void loadDashboard(days);
    void loadQueries();
    void loadRecords(recordEngineFilter, recordFrom, recordTo);
  }, [
    days,
    recordEngineFilter,
    recordFrom,
    recordTo,
    loadDashboard,
    loadQueries,
    loadRecords,
  ]);

  const visibleQueries = useMemo(() => {
    const kw = queryKeyword.trim().toLowerCase();
    return queries.filter((q) => {
      if (queryEngineFilter && q.engine !== queryEngineFilter) return false;
      if (kw && !q.queryText.toLowerCase().includes(kw)) return false;
      return true;
    });
  }, [queries, queryKeyword, queryEngineFilter]);
  const queryPaging = useClientPagination(visibleQueries, 10);
  const recordPaging = useClientPagination(records, 10);

  const saveQuery = async () => {
    if (queryForm.queryText.trim().length === 0) {
      setNotice({ tone: 'error', text: '질의 문구를 입력하세요.' });
      return;
    }
    const contentId = parseOptionalId(queryForm.contentId);
    if (contentId === null) {
      setNotice({ tone: 'error', text: '콘텐츠 ID는 양의 정수여야 합니다.' });
      return;
    }
    setQuerySaving(true);
    setNotice(null);
    try {
      const input = {
        engine: queryForm.engine,
        queryText: queryForm.queryText.trim(),
        contentId: contentId ?? null,
        active: queryForm.active,
      };
      if (editingQueryId == null) {
        await geoApi.createCitationQuery(input);
        setNotice({ tone: 'success', text: '질의 세트를 등록했습니다.' });
      } else {
        await geoApi.updateCitationQuery(editingQueryId, input);
        setNotice({ tone: 'success', text: '질의 세트를 수정했습니다.' });
      }
      setQueryForm(EMPTY_QUERY_FORM);
      setEditingQueryId(null);
      await loadQueries();
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, '질의 세트 저장에 실패했습니다.'),
      });
    } finally {
      setQuerySaving(false);
    }
  };

  const editQuery = (query: CitationQuery) => {
    setEditingQueryId(query.id);
    setQueryForm({
      engine: query.engine,
      queryText: query.queryText,
      contentId: query.contentId == null ? '' : String(query.contentId),
      active: query.active,
    });
  };

  const deleteQuery = async (query: CitationQuery) => {
    const confirmed = await confirmAction(
      `질의 세트를 삭제하시겠습니까?\n"${query.queryText}"`,
    );
    if (!confirmed) return;
    try {
      await geoApi.deleteCitationQuery(query.id);
      setNotice({ tone: 'success', text: '질의 세트를 삭제했습니다.' });
      if (editingQueryId === query.id) {
        setEditingQueryId(null);
        setQueryForm(EMPTY_QUERY_FORM);
      }
      await loadQueries();
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, '질의 세트 삭제에 실패했습니다.'),
      });
    }
  };

  const saveRecord = async () => {
    const contentId = parseOptionalId(recordForm.contentId);
    if (contentId === null) {
      setNotice({ tone: 'error', text: '콘텐츠 ID는 양의 정수여야 합니다.' });
      return;
    }
    if (recordForm.queryText.trim().length === 0 && contentId === undefined) {
      setNotice({
        tone: 'error',
        text: '질의 문구 또는 콘텐츠 ID 중 하나는 입력하세요.',
      });
      return;
    }
    setRecordSaving(true);
    setNotice(null);
    try {
      await geoApi.createCitation({
        engine: recordForm.engine,
        queryText: recordForm.queryText.trim() || undefined,
        contentId,
        cited: recordForm.cited,
        citedUrl: recordForm.citedUrl.trim() || undefined,
      });
      setNotice({ tone: 'success', text: '인용 기록을 등록했습니다.' });
      setRecordForm(EMPTY_RECORD_FORM);
      refreshAll();
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, '인용 기록 등록에 실패했습니다.'),
      });
    } finally {
      setRecordSaving(false);
    }
  };

  const deleteRecord = async (record: CitationRecord) => {
    const confirmed = await confirmAction('이 인용 기록을 삭제하시겠습니까?');
    if (!confirmed) return;
    try {
      await geoApi.deleteCitation(record.id);
      setNotice({ tone: 'success', text: '인용 기록을 삭제했습니다.' });
      refreshAll();
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, '인용 기록 삭제에 실패했습니다.'),
      });
    }
  };

  const onCsvFileSelected = async (file: File | undefined) => {
    setCsvResult(null);
    if (!file) return;
    const text = await file.text();
    setCsvName(file.name);
    setCsvText(text);
    setCsvPreview(parseCsvPreview(text));
  };

  const importCsv = async () => {
    if (csvText.length === 0) return;
    const confirmed = await confirmAction(
      `CSV ${csvPreview?.totalRows ?? 0}행을 가져오시겠습니까?\n파일: ${csvName}`,
    );
    if (!confirmed) return;
    setCsvImporting(true);
    setNotice(null);
    try {
      const result = await geoApi.importCitationsCsv(csvText);
      setCsvResult(result);
      setNotice({
        tone: result.failed > 0 ? 'error' : 'success',
        text: `CSV 가져오기 완료: 성공 ${result.imported}건, 실패 ${result.failed}건`,
      });
      refreshAll();
    } catch (e) {
      setNotice({
        tone: 'error',
        text: errorMessage(e, 'CSV 가져오기에 실패했습니다.'),
      });
    } finally {
      setCsvImporting(false);
    }
  };

  let querySaveLabel = editingQueryId == null ? '등록' : '수정 저장';
  if (querySaving) {
    querySaveLabel = '저장 중...';
  }

  const maxDayChecks = useMemo(
    () => Math.max(1, ...(dashboard?.byDay.map((d) => d.checks) ?? [1])),
    [dashboard],
  );

  return (
    <div className="space-y-4">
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

      <SectionCard
        title="인용 기록"
        description="엔진별 점검 결과(인용 여부)를 직접 등록하거나 CSV로 일괄 가져옵니다."
      >
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <GeoDropdown
            label="엔진"
            value={recordEngineFilter}
            options={ENGINE_FILTER_OPTIONS}
            onChange={setRecordEngineFilter}
          />
          <DatetimeLocalField
            label="시작 일시"
            value={recordFrom}
            onChange={setRecordFrom}
            timePreset="start"
          />
          <DatetimeLocalField
            label="종료 일시"
            value={recordTo}
            onChange={setRecordTo}
            timePreset="end"
          />
        </div>

        <AsyncBlock
          loading={recordsLoading}
          loadingLabel="인용 기록을 불러오는 중..."
          error={recordsError}
          onRetry={() =>
            void loadRecords(recordEngineFilter, recordFrom, recordTo)
          }
          isEmpty={records.length === 0}
          emptyTitle="인용 기록이 없습니다"
          emptyDescription="아래 폼으로 등록하거나 CSV를 가져오세요."
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="w-32 px-2 py-2 font-medium">엔진</th>
                  <th className="px-2 py-2 font-medium">질의</th>
                  <th className="w-24 px-2 py-2 font-medium">콘텐츠 ID</th>
                  <th className="w-20 px-2 py-2 text-center font-medium">
                    인용
                  </th>
                  <th className="w-36 px-2 py-2 font-medium">점검 시각</th>
                  <th className="w-20 px-2 py-2 text-right font-medium">
                    관리
                  </th>
                </tr>
              </thead>
              <tbody>
                {recordPaging.pageItems.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100">
                    <td className="px-2 py-2 font-medium text-slate-700">
                      {engineLabel(r.engine)}
                    </td>
                    <td className="px-2 py-2">
                      <span
                        className="block max-w-[360px] truncate text-slate-800"
                        title={r.queryText ?? undefined}
                      >
                        {r.queryText ?? '-'}
                      </span>
                      {r.citedUrl ? (
                        <a
                          href={r.citedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block max-w-[360px] truncate text-xs text-blue-600 hover:underline"
                          title={r.citedUrl}
                        >
                          {r.citedUrl}
                        </a>
                      ) : null}
                    </td>
                    <td className="px-2 py-2 text-slate-500">
                      {r.contentId ?? '-'}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold',
                          r.cited
                            ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-500',
                        )}
                      >
                        {r.cited ? '인용됨' : '미인용'}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-xs text-slate-500">
                      {formatDateTime(r.checkedAt ?? r.createdAt)}
                    </td>
                    <td className="px-2 py-2 text-right">
                      <GeoButton
                        variant="danger"
                        onClick={() => void deleteRecord(r)}
                      >
                        <IconTrash className="h-4 w-4" />
                        삭제
                      </GeoButton>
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
                {recordPaging.total}
              </span>
              건
            </p>
            <PaginationNumberBar
              variant="toolbar"
              page={recordPaging.page}
              totalPages={recordPaging.totalPages}
              total={recordPaging.total}
              onPageChange={recordPaging.setPage}
            />
          </div>
        </AsyncBlock>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <h4 className="mb-2 text-sm font-semibold text-slate-800">
              인용 기록 등록
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <GeoDropdown
                label="엔진"
                value={recordForm.engine}
                options={ENGINE_OPTIONS}
                onChange={(v) =>
                  setRecordForm((prev) => ({ ...prev, engine: v }))
                }
                required
              />
              <TextField
                label="콘텐츠 ID (선택)"
                value={recordForm.contentId}
                onChange={(v) =>
                  setRecordForm((prev) => ({ ...prev, contentId: v }))
                }
                placeholder="예: 123"
              />
              <div className="sm:col-span-2">
                <TextField
                  label="질의 문구"
                  value={recordForm.queryText}
                  onChange={(v) =>
                    setRecordForm((prev) => ({ ...prev, queryText: v }))
                  }
                  placeholder="점검한 질의"
                />
              </div>
              <div className="sm:col-span-2">
                <TextField
                  label="인용 URL (선택)"
                  value={recordForm.citedUrl}
                  onChange={(v) =>
                    setRecordForm((prev) => ({ ...prev, citedUrl: v }))
                  }
                  placeholder="https://..."
                  inputType="url"
                />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <GeoToggle
                label="인용됨"
                checked={recordForm.cited}
                onChange={(checked) =>
                  setRecordForm((prev) => ({ ...prev, cited: checked }))
                }
              />
              <GeoButton
                variant="primary"
                onClick={() => void saveRecord()}
                disabled={recordSaving}
              >
                <IconPlus className="h-4 w-4" />
                {recordSaving ? '등록 중...' : '기록 등록'}
              </GeoButton>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <h4 className="mb-2 text-sm font-semibold text-slate-800">
              CSV 가져오기
            </h4>
            <p className="mb-2 text-xs text-slate-500">
              헤더 행을 포함한 CSV 파일을 선택하면 미리보기 후 서버로
              전송합니다. 열 구성은 백엔드 가져오기 규격을 따릅니다.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-label="CSV 파일 선택"
              onChange={(e) => void onCsvFileSelected(e.target.files?.[0])}
            />
            <div className="flex flex-wrap items-center gap-2">
              <GeoButton onClick={() => fileInputRef.current?.click()}>
                <IconDownload className="h-4 w-4" />
                파일 선택
              </GeoButton>
              <span
                className="min-w-0 truncate text-sm text-slate-600"
                title={csvName || undefined}
              >
                {csvName || '선택된 파일 없음'}
              </span>
            </div>
            {csvPreview ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-slate-600">
                  헤더: {csvPreview.headers.join(', ') || '-'} · 데이터{' '}
                  {csvPreview.totalRows}행
                </p>
                {csvPreview.errors.length > 0 ? (
                  <NoticeBanner tone="warning">
                    <ul className="list-disc space-y-0.5 pl-4">
                      {csvPreview.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </NoticeBanner>
                ) : null}
                {csvPreview.rows.length > 0 ? (
                  <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-slate-500">
                          {csvPreview.headers.map((h) => (
                            <th key={h} className="px-2 py-1.5 font-medium">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {csvPreview.rows.map((row, i) => (
                          <tr key={i} className="border-b border-slate-100">
                            {row.map((cell, j) => (
                              <td
                                key={j}
                                className="max-w-[180px] truncate px-2 py-1.5 text-slate-700"
                                title={cell}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                <GeoButton
                  variant="primary"
                  onClick={() => void importCsv()}
                  disabled={csvImporting || csvPreview.totalRows === 0}
                >
                  {csvImporting
                    ? '가져오는 중...'
                    : `${csvPreview.totalRows}행 가져오기`}
                </GeoButton>
              </div>
            ) : null}
            {csvResult ? (
              <div className="mt-3">
                <NoticeBanner
                  tone={csvResult.failed > 0 ? 'warning' : 'success'}
                >
                  성공 {csvResult.imported}건 · 실패 {csvResult.failed}건
                  {csvResult.errors.length > 0 ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {csvResult.errors.slice(0, 10).map((err, i) => (
                        <li key={`${err.line}-${i}`}>
                          {err.line}행: {err.message}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </NoticeBanner>
              </div>
            ) : null}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
