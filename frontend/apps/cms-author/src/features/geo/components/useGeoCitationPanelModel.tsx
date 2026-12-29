'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useClientPagination } from '@/shared/hooks/useClientPagination';
import { confirmAction } from '@/shared/lib/confirm-action';

import { type CsvPreview, parseCsvPreview } from '../lib/geo-logic';
import { geoApi } from '../services/geo-api';
import type { CitationDashboard, CitationImportResult, CitationQuery, CitationRecord } from '../types';
import { EMPTY_QUERY_FORM, EMPTY_RECORD_FORM, errorMessage, parseOptionalId,QueryForm, RecordForm } from './geo-citation-panel-helpers';

export function useGeoCitationPanelModel() {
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

  return { notice, setNotice, days, setDays, dashboard, setDashboard, dashboardLoading, setDashboardLoading, dashboardError, setDashboardError, queries, setQueries, queriesLoading, setQueriesLoading, queriesError, setQueriesError, queryKeyword, setQueryKeyword, queryEngineFilter, setQueryEngineFilter, queryForm, setQueryForm, editingQueryId, setEditingQueryId, querySaving, setQuerySaving, records, setRecords, recordsLoading, setRecordsLoading, recordsError, setRecordsError, recordEngineFilter, setRecordEngineFilter, recordFrom, setRecordFrom, recordTo, setRecordTo, recordForm, setRecordForm, recordSaving, setRecordSaving, csvName, setCsvName, csvText, setCsvText, csvPreview, setCsvPreview, csvImporting, setCsvImporting, csvResult, setCsvResult, fileInputRef, loadDashboard, loadQueries, loadRecords, refreshAll, visibleQueries, queryPaging, recordPaging, saveQuery, editQuery, deleteQuery, saveRecord, deleteRecord, onCsvFileSelected, importCsv, querySaveLabel, maxDayChecks };
}
