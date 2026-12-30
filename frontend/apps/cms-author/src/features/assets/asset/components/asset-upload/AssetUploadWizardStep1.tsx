'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */

import { File, FolderOpen } from 'lucide-react';

import { acceptAttributeValue } from '@/features/assets/asset/lib/constants/asset-upload-policy';
import { IconChevronRight, IconPlus } from '@/shared/components/UiIcons';

import { UploadStepPreview } from './AssetUploadStepPreview';
import { useAssetUploadWizardActions } from './useAssetUploadWizardActions';
import { useAssetUploadWizardState } from './useAssetUploadWizardState';

import { Button } from '@sunset/ui';

type AssetUploadWizardStep1Props = Readonly<{ model: ReturnType<typeof useAssetUploadWizardState> & ReturnType<typeof useAssetUploadWizardActions> }>;

export function AssetUploadWizardStep1({ model }: AssetUploadWizardStep1Props) {
  const { candidates, busy, dragActive, setDragActive, pickerMenuOpen, setPickerMenuOpen, setHoveredRelativePath, canCreate, fileInputId, folderInputId, pickFilesFromEvent, onDropFiles, requestUploadUrls, groupedByDirectory, hoveredCandidate } = model;
  return (
            <div className="space-y-3">
              <input
                id={fileInputId}
                type="file"
                multiple
                className="hidden"
                disabled={!canCreate || busy}
                accept={acceptAttributeValue()}
                onChange={(e) => pickFilesFromEvent(e.target.files)}
              />
              <input
                id={folderInputId}
                type="file"
                multiple
                className="hidden"
                disabled={!canCreate || busy}
                accept={acceptAttributeValue()}
                onChange={(e) => pickFilesFromEvent(e.target.files)}
                {...({ webkitdirectory: '' } as Record<string, string>)}
              />

              <div className="relative">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-lg"
                  disabled={!canCreate || busy}
                  onClick={() => setPickerMenuOpen((prev) => !prev)}
                >
                  <IconPlus className="mr-1 h-4 w-4" aria-hidden />
                  파일/폴더 선택
                </Button>
                <div
                  className={`absolute left-0 top-11 z-10 w-56 rounded-lg border border-slate-200 bg-white p-1 shadow-lg ${
                    pickerMenuOpen ? 'block' : 'hidden'
                  }`}
                >
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setPickerMenuOpen(false);
                      const el = document.getElementById(fileInputId) as HTMLInputElement | null;
                      el?.click();
                    }}
                  >
                    <File className="h-4 w-4 shrink-0" aria-hidden />
                    파일 선택
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setPickerMenuOpen(false);
                      const el = document.getElementById(folderInputId) as HTMLInputElement | null;
                      el?.click();
                    }}
                  >
                    <FolderOpen className="h-4 w-4 shrink-0" aria-hidden />
                    폴더 선택 (하위 경로 유지)
                  </button>
                </div>
              </div>

              <button
                type="button"
                className={`mt-2 w-full rounded-xl border-2 border-dashed px-4 py-6 text-center text-sm transition ${
                  dragActive ? 'border-foreground/40 bg-accent text-foreground' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                } ${!canCreate || busy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                onClick={() => {
                  if (!canCreate || busy) return;
                  setPickerMenuOpen((prev) => !prev);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  if (!canCreate || busy) return;
                  setDragActive(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!canCreate || busy) return;
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={onDropFiles}
                aria-label="파일 또는 폴더를 드래그하여 업로드 목록으로 추가"
              >
                <div className="font-medium">여기에 파일/폴더를 드롭하세요</div>
                <div className="mt-1 text-xs text-slate-500">
                  또는 위 버튼에서 파일/폴더를 선택할 수 있습니다. (최대 10개 / 파일별 정책 용량 제한)
                </div>
              </button>

              <UploadStepPreview
                candidates={candidates}
                groupedByDirectory={groupedByDirectory}
                hoveredCandidate={hoveredCandidate}
                setHoveredRelativePath={setHoveredRelativePath}
              />

              <div className="mt-4 flex justify-end">
                <Button
                  className="rounded-lg"
                  disabled={!canCreate || busy || candidates.length === 0}
                  onClick={() => void requestUploadUrls()}
                >
                  <IconChevronRight className="mr-1 h-4 w-4" aria-hidden />
                  {busy ? '준비 중…' : '다음'}
                </Button>
              </div>
            </div>
  );
}
