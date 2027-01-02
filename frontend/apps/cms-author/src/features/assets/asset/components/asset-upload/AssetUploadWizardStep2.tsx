'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */

import { schemaEnumOptionLabel } from '@/features/assets/asset/lib/asset-metadata-ui';
import { IconCheck, IconChevronLeft, IconChevronRight, IconPlus, IconRotateCcw } from '@/shared/components/UiIcons';

import { uploadPercent } from './asset-upload-progress';
import { AssetUploadProgressPanel } from './AssetUploadProgressPanel';
import { useAssetUploadWizardActions } from './useAssetUploadWizardActions';
import { useAssetUploadWizardState } from './useAssetUploadWizardState';

import { Button, Input, Select } from '@sunset/ui';

type AssetUploadWizardStep2Props = Readonly<{ model: ReturnType<typeof useAssetUploadWizardState> & ReturnType<typeof useAssetUploadWizardActions> }>;

export function AssetUploadWizardStep2({ model }: AssetUploadWizardStep2Props) {
  const { setStep, candidates, activeCandidateKey, setActiveCandidateKey, busy, saveWebpDerivative, setSaveWebpDerivative, canCreate, patchCandidate, candidateKeyOf, activeCandidate, activeIndex, editableSchemaFieldsForActive, schemaLoadErrorForActive, patchActiveSchemaValue, schemaFieldValueOfActive, doUpload, retryFailedUploads, retryOneUpload, progressOf, uploadSummary } = model;
  const activeStatus = activeCandidate ? progressOf(activeCandidate).status : 'pending';
  // 이미 업로드된 자산의 메타데이터를 고쳐도 반영되지 않으므로 입력을 잠근다.
  const fieldsDisabled = busy || activeStatus === 'success';
  const remainingCount = uploadSummary.pendingCount + uploadSummary.failedCount;
  const retryOnly = uploadSummary.failedCount > 0 && uploadSummary.pendingCount === 0;
  let uploadButtonLabel = '업로드';
  if (busy) {
    uploadButtonLabel = '업로드 중…';
  } else if (uploadSummary.allSuccess) {
    uploadButtonLabel = '업로드 완료';
  } else if (retryOnly) {
    uploadButtonLabel = `실패한 파일 ${uploadSummary.failedCount}개 다시 시도`;
  } else if (uploadSummary.successCount > 0) {
    uploadButtonLabel = `남은 ${remainingCount}개 업로드`;
  }
  let UploadButtonIcon = IconPlus;
  if (uploadSummary.allSuccess) {
    UploadButtonIcon = IconCheck;
  } else if (retryOnly) {
    UploadButtonIcon = IconRotateCcw;
  }
  return (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="text-sm text-slate-600">
                각 파일별 제목·설명·대체 텍스트(필수)·태그(선택)를 입력하세요. SHA-256 체크섬은 업로드 파일 기준으로 자동
                계산됩니다.
              </div>

              <div className="mt-3 shrink-0 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {candidates.map((c) => {
                    const key = candidateKeyOf(c);
                    const active = key === activeCandidateKey;
                    const hasAlt = c.altText.trim().length > 0;
                    const entry = progressOf(c);
                    let statusBadge = null;
                    if (entry.status === 'success') {
                      statusBadge = <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">성공</span>;
                    } else if (entry.status === 'failed') {
                      statusBadge = <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-rose-700">실패</span>;
                    } else if (entry.status === 'uploading') {
                      statusBadge = <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-foreground">{uploadPercent(entry)}%</span>;
                    }
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        title={c.file.name}
                        className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition ${
                          active
                            ? 'border-foreground/40 bg-accent text-foreground'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        onClick={() => setActiveCandidateKey(key)}
                      >
                        <span className="max-w-[12rem] truncate" title={c.file.name}>{c.file.name}</span>
                        {statusBadge}
                        {hasAlt || entry.status === 'success' ? null : (
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                            alt 필수
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                    disabled={candidates.length <= 1 || activeIndex <= 0}
                    onClick={() => {
                      const prev = candidates[Math.max(0, activeIndex - 1)];
                      if (!prev) return;
                      setActiveCandidateKey(candidateKeyOf(prev));
                    }}
                  >
                    <IconChevronLeft className="mr-1 h-4 w-4" aria-hidden />
                    이전 자산
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                    disabled={candidates.length <= 1 || activeIndex < 0 || activeIndex >= candidates.length - 1}
                    onClick={() => {
                      const next = candidates[Math.min(candidates.length - 1, activeIndex + 1)];
                      if (!next) return;
                      setActiveCandidateKey(candidateKeyOf(next));
                    }}
                  >
                    <IconChevronRight className="mr-1 h-4 w-4" aria-hidden />
                    다음 자산
                  </Button>
                </div>
              </div>

              <div role="tabpanel" className="mt-3 min-h-0 flex-1 overflow-auto pr-1">
                {activeCandidate ? (
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="truncate text-sm font-medium" title={activeCandidate.file.name}>{activeCandidate.file.name}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {activeCandidate.fileKey ? `경로: ${activeCandidate.fileKey}` : ''}
                        </p>
                        {activeCandidate.uploadFolderPath ? (
                          <p className="mt-1 text-xs text-slate-500">폴더(상대): {activeCandidate.uploadFolderPath}</p>
                        ) : null}
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        {activeCandidate.uploadedDate ? `업로드일: ${activeCandidate.uploadedDate}` : ''}
                      </div>
                    </div>

                    {activeStatus === 'success' ? (
                      <div className="mt-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs text-emerald-800">
                        업로드가 완료된 자산입니다. 메타데이터 수정은 자산 상세 화면에서 해 주세요.
                      </div>
                    ) : null}
                    <label className="mt-2 block">
                      <span className="block text-xs font-medium text-slate-800">제목 (기본: 파일명)</span>
                      <Input
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        maxLength={500}
                        value={activeCandidate.titleText}
                        disabled={fieldsDisabled}
                        onChange={(e) => {
                          patchCandidate(activeCandidate.file, { titleText: e.target.value });
                        }}
                      />
                    </label>

                    {activeCandidate.file.type.startsWith('image/') &&
                    !activeCandidate.file.type.toLowerCase().includes('svg') ? (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2">
                        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-800">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={saveWebpDerivative}
                            disabled={fieldsDisabled}
                            onChange={(e) => setSaveWebpDerivative(e.target.checked)}
                          />
                          <span>최적화 사본 저장</span>
                        </label>
                      </div>
                    ) : null}

                    <label className="mt-2 block">
                      <span className="block text-xs font-medium text-slate-800">설명 (선택)</span>
                      <textarea
                        className="mt-1 w-full min-h-[3rem] rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        value={activeCandidate.descriptionText}
                        disabled={fieldsDisabled}
                        onChange={(e) => {
                          patchCandidate(activeCandidate.file, { descriptionText: e.target.value });
                        }}
                      />
                    </label>

                    <label className="mt-2 block">
                      <span className="block text-xs font-medium text-slate-800">대체 텍스트*</span>
                      <textarea
                        className="mt-1 w-full min-h-[3.5rem] rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        maxLength={500}
                        value={activeCandidate.altText}
                        disabled={fieldsDisabled}
                        onChange={(e) => {
                          patchCandidate(activeCandidate.file, { altText: e.target.value });
                        }}
                      />
                    </label>

                    <label className="mt-2 block">
                      <span className="block text-xs font-medium text-slate-800">tags (쉼표 구분)</span>
                      <Input
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        value={activeCandidate.tagsText}
                        disabled={fieldsDisabled}
                        onChange={(e) => {
                          patchCandidate(activeCandidate.file, { tagsText: e.target.value });
                        }}
                        placeholder="banner, main"
                      />
                    </label>

                    {schemaLoadErrorForActive ? (
                      <div className="mt-3 rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground">
                        스키마 기반 메타데이터를 불러오지 못했습니다. ({schemaLoadErrorForActive})
                      </div>
                    ) : null}

                    {editableSchemaFieldsForActive.length > 0 ? (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                        <p className="text-xs font-semibold text-slate-900">스키마 기반 메타데이터</p>
                        <div className="mt-2 grid gap-3 sm:grid-cols-2">
                          {editableSchemaFieldsForActive.map((f) => { // NOSONAR - schema-driven renderer with type branches
                            const key = f.fieldKey;
                            const t = (f.fieldType ?? '').trim().toUpperCase();
                            const raw = schemaFieldValueOfActive(key);
                            const commonLabel = (
                              <span className="block text-xs font-medium text-slate-700">
                                {f.label}
                                {f.required ? <span className="text-rose-600"> *</span> : null}
                              </span>
                            );
                            if (t === 'TEXTAREA') {
                              return (
                                <label key={key} className="sm:col-span-2">
                                  {commonLabel}
                                  <textarea
                                    className="mt-1 w-full min-h-[3rem] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                                    value={typeof raw === 'string' ? raw : ''}
                                    disabled={fieldsDisabled}
                                    placeholder={f.placeholder ?? undefined}
                                    onChange={(e) => patchActiveSchemaValue(key, e.target.value)}
                                  />
                                </label>
                              );
                            }
                            if (t === 'SELECT') {
                              const v = typeof raw === 'string' ? raw : '';
                              return (
                                <label key={key}>
                                  {commonLabel}
                                  <Select
                                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                                    value={v}
                                    disabled={fieldsDisabled}
                                    onChange={(e) => patchActiveSchemaValue(key, e.target.value)}
                                  >
                                    <option value="">선택…</option>
                                    {(f.enumValues ?? []).map((opt) => (
                                      <option key={opt} value={opt}>
                                        {schemaEnumOptionLabel(f.fieldKey, opt)}
                                      </option>
                                    ))}
                                  </Select>
                                </label>
                              );
                            }
                            if (t === 'DATE') {
                              const v = typeof raw === 'string' ? raw : '';
                              return (
                                <label key={key}>
                                  {commonLabel}
                                  <Input
                                    type="date"
                                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                                    value={v}
                                    disabled={fieldsDisabled}
                                    onChange={(e) => patchActiveSchemaValue(key, e.target.value)}
                                  />
                                </label>
                              );
                            }
                            if (t === 'NUMBER') {
                              const v = typeof raw === 'number' ? String(raw) : '';
                              return (
                                <label key={key}>
                                  {commonLabel}
                                  <Input
                                    type="number"
                                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                                    value={v}
                                    disabled={fieldsDisabled}
                                    placeholder={f.placeholder ?? undefined}
                                    onChange={(e) => {
                                      const s = e.target.value;
                                      if (s.trim().length === 0) patchActiveSchemaValue(key, null);
                                      else patchActiveSchemaValue(key, Number(s));
                                    }}
                                  />
                                </label>
                              );
                            }
                            if (t === 'BOOLEAN') {
                              let v = '';
                              if (typeof raw === 'boolean') {
                                v = raw ? 'true' : 'false';
                              }
                              return (
                                <label key={key}>
                                  {commonLabel}
                                  <Select
                                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                                    value={v}
                                    disabled={fieldsDisabled}
                                    onChange={(e) => {
                                      const s = e.target.value;
                                      if (s === '') patchActiveSchemaValue(key, null);
                                      else patchActiveSchemaValue(key, s === 'true');
                                    }}
                                  >
                                    <option value="">선택…</option>
                                    <option value="true">true</option>
                                    <option value="false">false</option>
                                  </Select>
                                </label>
                              );
                            }
                            if (t === 'MULTISELECT') {
                              const v = Array.isArray(raw) ? raw.join(', ') : '';
                              return (
                                <label key={key} className="sm:col-span-2">
                                  {commonLabel}
                                  <Input
                                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                                    value={v}
                                    disabled={fieldsDisabled}
                                    placeholder={f.placeholder ?? '쉼표로 구분'}
                                    onChange={(e) => {
                                      const list = e.target.value
                                        .split(',')
                                        .map((x) => x.trim())
                                        .filter((x) => x.length > 0);
                                      patchActiveSchemaValue(key, list.length > 0 ? list : null);
                                    }}
                                  />
                                </label>
                              );
                            }
                            // default TEXT
                            return (
                              <label key={key}>
                                {commonLabel}
                                <Input
                                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                                  value={typeof raw === 'string' ? raw : ''}
                                  disabled={fieldsDisabled}
                                  placeholder={f.placeholder ?? undefined}
                                  onChange={(e) => patchActiveSchemaValue(key, e.target.value)}
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <AssetUploadProgressPanel
                candidates={candidates}
                progressOf={progressOf}
                summary={uploadSummary}
                busy={busy}
                canCreate={canCreate}
                onRetryOne={(c) => void retryOneUpload(c)}
                onRetryFailed={() => void retryFailedUploads()}
              />

              <div className="shrink-0 mt-4 flex justify-end gap-2 border-t border-slate-200/80 bg-white pt-3">
                <Button variant="outline" className="rounded-lg" disabled={busy} onClick={() => setStep(1)}>
                  <IconChevronLeft className="mr-1 h-4 w-4" aria-hidden />
                  이전
                </Button>
                <Button
                  className="rounded-lg"
                  disabled={busy || !canCreate || remainingCount === 0}
                  onClick={() => void doUpload()}
                >
                  <UploadButtonIcon className="mr-1 h-4 w-4" aria-hidden />
                  {uploadButtonLabel}
                </Button>
              </div>
            </div>
  );
}
