'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */

import { formatBytes, ruleForFile } from '@/features/assets/asset/lib/constants/asset-upload-policy';


export const GROUP_SELECTION_ALL = 'ALL';

export const MAX_UPLOAD_FILES = 10;

export function extractRelativePath(file: File): string {
  const wrp = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return wrp && wrp.length > 0 ? wrp : file.name;
}

export function extractUploadFolderPath(relativePath: string): string {
  const lastSlash = relativePath.lastIndexOf('/');
  if (lastSlash <= 0) return '';
  return relativePath.slice(0, lastSlash);
}

export type MaybeFileEntry = {
  isFile: true;
  isDirectory: false;
  name: string;
  file: (success: (file: File) => void, error?: (err: DOMException) => void) => void;
};

export type MaybeDirectoryEntry = {
  isFile: false;
  isDirectory: true;
  name: string;
  createReader: () => {
    readEntries: (
      success: (entries: MaybeFsEntry[]) => void,
      error?: (err: DOMException) => void,
    ) => void;
  };
};

export type MaybeFsEntry = MaybeFileEntry | MaybeDirectoryEntry;

export type DropItemWithEntry = DataTransferItem & {
  webkitGetAsEntry?: () => FileSystemEntry | MaybeFsEntry | null;
};

export function toMaybeFsEntry(entry: FileSystemEntry | MaybeFsEntry | null): MaybeFsEntry | null {
  if (entry == null) {
    return null;
  }
  const maybe = entry as Partial<MaybeFsEntry>;
  if (maybe.isFile === true && typeof (maybe as MaybeFileEntry).file === 'function') {
    return maybe as MaybeFileEntry;
  }
  if (maybe.isDirectory === true && typeof (maybe as MaybeDirectoryEntry).createReader === 'function') {
    return maybe as MaybeDirectoryEntry;
  }
  return null;
}

export function fileFromEntry(entry: MaybeFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(resolve, (err) => reject(err));
  });
}

export function readAllEntries(dir: MaybeDirectoryEntry): Promise<MaybeFsEntry[]> {
  return new Promise((resolve, reject) => {
    const reader = dir.createReader();
    const out: MaybeFsEntry[] = [];
    const pump = () => {
      reader.readEntries(
        (entries) => {
          if (entries.length === 0) {
            resolve(out);
            return;
          }
          out.push(...entries);
          pump();
        },
        (err) => reject(err),
      );
    };
    pump();
  });
}

export function attachRelativePath(file: File, relativePath: string): void {
  const normalized = relativePath.replaceAll('\\', '/');
  try {
    Object.defineProperty(file, 'webkitRelativePath', {
      value: normalized,
      configurable: true,
    });
  } catch {
    // ignore: fallback to file.name-based path extraction
  }
}

export async function collectFilesFromEntry(
  entry: MaybeFsEntry,
  parentPath: string,
  limit: number,
): Promise<File[]> {
  if (limit <= 0) {
    return [];
  }
  if (entry.isFile) {
    const file = await fileFromEntry(entry);
    attachRelativePath(file, `${parentPath}${entry.name}`);
    return [file];
  }
  const children = await readAllEntries(entry);
  const out: File[] = [];
  for (const child of children) {
    const remain = limit - out.length;
    if (remain <= 0) {
      break;
    }
    const files = await collectFilesFromEntry(child, `${parentPath}${entry.name}/`, remain);
    out.push(...files);
  }
  return out;
}

export async function getDroppedFiles(e: React.DragEvent<HTMLElement>): Promise<File[]> {
  const items = [...e.dataTransfer.items];
  const entryItems: MaybeFsEntry[] = [];
  for (const item of items) {
    if (item.kind !== 'file') {
      continue;
    }
    const entry = toMaybeFsEntry((item as DropItemWithEntry).webkitGetAsEntry?.() ?? null);
    if (entry) {
      entryItems.push(entry);
    }
  }
  if (entryItems.length === 0) {
    return [...e.dataTransfer.files].slice(0, MAX_UPLOAD_FILES);
  }
  const out: File[] = [];
  for (const entry of entryItems) {
    const remain = MAX_UPLOAD_FILES - out.length;
    if (remain <= 0) {
      break;
    }
    const files = await collectFilesFromEntry(entry, '', remain);
    out.push(...files);
  }
  return out;
}

export function validatePickedFiles(arr: File[]): string | null {
  const invalid = arr.filter((f) => !ruleForFile(f));
  if (invalid.length > 0) {
    const invalidNames = invalid.map((x) => `${x.name} / ${x.type || 'mime-unknown'}`).join(', ');
    return `지원하지 않는 파일 형식이 있습니다. (${invalidNames})`;
  }
  const tooBig = arr.filter((f) => {
    const max = ruleForFile(f)?.maxBytes;
    return typeof max === 'number' && f.size > max;
  });
  if (tooBig.length > 0) {
    const first = tooBig[0];
    const rule = ruleForFile(first);
    const limit = rule?.maxBytes ?? 0;
    return `용량 제한을 초과한 파일이 포함되어 있습니다. (${first.name}: ${formatBytes(first.size)} / 제한 ${formatBytes(limit)})`;
  }
  if (arr.length > MAX_UPLOAD_FILES) {
    return `최대 ${MAX_UPLOAD_FILES}개까지만 업로드할 수 있습니다.`;
  }
  return null;
}

export async function sha256HexOfFile(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export type UploadCandidate = {
  /** 파일명·경로가 겹쳐도 구분되는 후보 식별자. 진행률 상태의 키로 쓴다. */
  candidateId: string;
  file: File;
  relativePath: string;
  uploadFolderPath: string;
  previewUrl: string;
  uploadUrl: string;
  fileKey: string;
  groupCode: string;
  uploadedDate: string;
  titleText: string;
  descriptionText: string;
  altText: string;
  tagsText: string;
  schemaCustom: Record<string, unknown>;
  width: number | null;
  height: number | null;
  busy: boolean;
};

export async function loadImageSize(src: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        resolve(null);
      } else {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
