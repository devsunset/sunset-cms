'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */
import { type ReactNode } from 'react';

import { DocumentTypeIcon } from '@/features/assets/asset/components/DocumentTypeIcon';
import { formatBytes } from '@/features/assets/asset/lib/constants/asset-upload-policy';

import { UploadCandidate } from './asset-upload-files';

export function UploadStepPreview({
  candidates,
  groupedByDirectory,
  hoveredCandidate,
  setHoveredRelativePath,
}: Readonly<{
  candidates: UploadCandidate[];
  groupedByDirectory: Array<[string, UploadCandidate[]]>;
  hoveredCandidate: UploadCandidate | null;
  setHoveredRelativePath: (path: string) => void;
}>) {
  const renderPreviewBox = (candidate: UploadCandidate): ReactNode => {
    const isImage = candidate.file.type.startsWith('image/');
    if (isImage) {
      return (
        <div className="mt-2 overflow-hidden rounded-md bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={candidate.previewUrl} alt={candidate.file.name} className="h-44 w-full object-contain" />
        </div>
      );
    }
    return (
      <div className="mt-2">
        <DocumentTypeIcon
          mimeType={candidate.file.type}
          variant="compact"
          aria-label={candidate.file.name}
        />
        <p className="mt-2 line-clamp-2 text-center text-xs font-medium text-slate-700" title={candidate.file.name}>{candidate.file.name}</p>
        <p className="mt-1 text-center text-[11px] text-slate-500">{candidate.file.type || 'unknown mime'}</p>
        <p className="mt-1 text-center text-[11px] text-slate-500">{formatBytes(candidate.file.size)}</p>
      </div>
    );
  };

  const folderListMode = candidates.some((c) => c.uploadFolderPath.length > 0);
  const singleFilePreviewMode = candidates.length === 1 && !folderListMode;

  if (candidates.length === 0) {
    return null;
  }

  if (singleFilePreviewMode) {
    return (
      <div className="rounded-lg border border-slate-200 p-2">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium" title={candidates[0].file.name}>{candidates[0].file.name}</p>
          <p className="text-xs text-slate-500">{formatBytes(candidates[0].file.size)}</p>
        </div>
        {renderPreviewBox(candidates[0])}
      </div>
    );
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="max-h-[40vh] overflow-auto rounded-lg border border-slate-200 p-2">
        {groupedByDirectory.map(([dir, files]) => (
          <div key={dir} className="mb-3 last:mb-0">
            <p
              className="mb-1 truncate text-xs font-semibold text-slate-600"
              title={dir === '.' ? '(루트)' : dir}
            >
              {dir === '.' ? '(루트)' : dir}
            </p>
            <div className="space-y-1">
              {files.map((c) => (
                <button
                  key={c.relativePath}
                  type="button"
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs ${
                    hoveredCandidate?.relativePath === c.relativePath
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                  onMouseEnter={() => setHoveredRelativePath(c.relativePath)}
                >
                  <span className="truncate" title={c.file.name}>{c.file.name}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-slate-500">{formatBytes(c.file.size)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-slate-200 p-2">
        {hoveredCandidate ? (
          <>
            <p className="truncate text-xs font-medium text-slate-700" title={`미리보기: ${hoveredCandidate.file.name}`}>미리보기: {hoveredCandidate.file.name}</p>
            {renderPreviewBox(hoveredCandidate)}
          </>
        ) : null}
      </div>
    </div>
  );
}
