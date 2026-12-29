'use client';


import { DatetimeLocalField, TextField } from '@/shared/components/FilterControls';
import { PaginationNumberBar } from '@/shared/components/ListPaging';
import { IconDownload, IconPlus, IconTrash } from '@/shared/components/ui-icons';

import { engineLabel, formatDateTime } from '../lib/geo-logic';
import { ENGINE_FILTER_OPTIONS,ENGINE_OPTIONS } from './geo-citation-panel-helpers';
import { AsyncBlock, GeoButton, GeoDropdown, GeoToggle, NoticeBanner, SectionCard } from './geo-ui';
import { useGeoCitationPanelModel } from './useGeoCitationPanelModel';

import { cn } from '@sunset/ui';

type GeoCitationPanelSecondaryViewProps = Readonly<{ model: ReturnType<typeof useGeoCitationPanelModel> }>;

export function GeoCitationPanelSecondaryView({ model }: GeoCitationPanelSecondaryViewProps) {
  const { records, recordsLoading, recordsError, recordEngineFilter, setRecordEngineFilter, recordFrom, setRecordFrom, recordTo, setRecordTo, recordForm, setRecordForm, recordSaving, csvName, csvPreview, csvImporting, csvResult, fileInputRef, loadRecords, recordPaging, saveRecord, deleteRecord, onCsvFileSelected, importCsv } = model;
  return (
    <>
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
    </>
  );
}
