'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

import { DocumentTypeIcon } from '@/features/assets/components/DocumentTypeIcon';
import { acceptAttributeValue, formatBytes, ruleForFile } from '@/features/assets/constants/asset-upload-policy';
import { parseTagsInput, schemaEnumOptionLabel } from '@/features/assets/lib/assetMetadataUi';
import {
  type AssetMetadataField,
  type AssetMetadataSchemaResolve,
  createAsset,
  requestUploadUrl,
  resolveAssetMetadataSchema,
} from '@/features/assets/services/assets';
import {
  ASSET_CUSTOM_METADATA_KEYS,
  type AssetCreateRequest,
} from '@/features/assets/types/Asset';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconChevronLeft, IconChevronRight, IconPlus, IconX } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, Input, Select } from '@sunset/ui';

export const GROUP_SELECTION_ALL = 'ALL';

export const MAX_UPLOAD_FILES = 10;

function extractRelativePath(file: File): string {
  const wrp = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return wrp && wrp.length > 0 ? wrp : file.name;
}

function extractUploadFolderPath(relativePath: string): string {
  const lastSlash = relativePath.lastIndexOf('/');
  if (lastSlash <= 0) return '';
  return relativePath.slice(0, lastSlash);
}

type MaybeFileEntry = {
  isFile: true;
  isDirectory: false;
  name: string;
  file: (success: (file: File) => void, error?: (err: DOMException) => void) => void;
};

type MaybeDirectoryEntry = {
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

type MaybeFsEntry = MaybeFileEntry | MaybeDirectoryEntry;

type DropItemWithEntry = DataTransferItem & {
  webkitGetAsEntry?: () => FileSystemEntry | MaybeFsEntry | null;
};

function toMaybeFsEntry(entry: FileSystemEntry | MaybeFsEntry | null): MaybeFsEntry | null {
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

function fileFromEntry(entry: MaybeFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(resolve, (err) => reject(err));
  });
}

function readAllEntries(dir: MaybeDirectoryEntry): Promise<MaybeFsEntry[]> {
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

function attachRelativePath(file: File, relativePath: string): void {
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

async function collectFilesFromEntry(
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

async function getDroppedFiles(e: React.DragEvent<HTMLElement>): Promise<File[]> {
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

function validatePickedFiles(arr: File[]): string | null {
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

async function sha256HexOfFile(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

type UploadCandidate = {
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

async function loadImageSize(src: string): Promise<{ width: number; height: number } | null> {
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

function UploadStepPreview({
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

export type AssetUploadWizardProps = Readonly<
  {
    canCreate: boolean;
    groupSelection: string;
    showGroupNodes: boolean;
    onUploadedToDate: (args: { groupCode: string; uploadedDate: string }) => void;
  } & (
    | {
        variant: 'modal';
        open: boolean;
        onClose: () => void;
      }
    | {
        variant: 'page';
      }
  )
>;

export function AssetUploadWizard(props: AssetUploadWizardProps) { // NOSONAR - page-size UI orchestrator
  const { push } = useToast();
  const isModal = props.variant === 'modal';
  const open = isModal ? props.open : true;
  const onClose = isModal ? props.onClose : () => {};
  const { canCreate, groupSelection, showGroupNodes, onUploadedToDate } = props;

  // 파일 후보(업로드 대상) 상태
  const [step, setStep] = useState<1 | 2>(1);
  const [candidates, setCandidates] = useState<UploadCandidate[]>([]);
  const [activeCandidateKey, setActiveCandidateKey] = useState<string>('');
  const [schemaByMime, setSchemaByMime] = useState<ReadonlyMap<string, AssetMetadataSchemaResolve>>(new Map());
  const [schemaLoadErrorByMime, setSchemaLoadErrorByMime] = useState<ReadonlyMap<string, string>>(new Map());

  useEffect(() => {
    if (isModal && !open) return;
    setStep(1);
    setCandidates([]);
    setPickerMenuOpen(false);
    setActiveCandidateKey('');
  }, [isModal, open]);

  const [busy, setBusy] = useState(false);
  const [saveWebpDerivative, setSaveWebpDerivative] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [pickerMenuOpen, setPickerMenuOpen] = useState(false);
  const [hoveredRelativePath, setHoveredRelativePath] = useState('');
  const fileInputId = 'asset-upload-file-input';
  const folderInputId = 'asset-upload-folder-input';

  useEffect(() => {
    if (isModal && !open) return;
    setErrorMsg(null);
    setBusy(false);
  }, [isModal, open]);

  useEffect(() => {
    if (candidates.length === 0) {
      setHoveredRelativePath('');
      return;
    }
    if (candidates.some((c) => c.relativePath === hoveredRelativePath)) {
      return;
    }
    setHoveredRelativePath(candidates[0].relativePath);
  }, [candidates, hoveredRelativePath]);

  useEffect(
    () => () => {
      for (const c of candidates) {
        URL.revokeObjectURL(c.previewUrl);
      }
    },
    [candidates],
  );

  const onPickFiles = (arr: File[]) => {
    if (arr.length === 0) return;
    const validationError = validatePickedFiles(arr);
    if (validationError != null) {
      setErrorMsg(validationError);
      return;
    }

    const nextCandidates = arr.slice(0, MAX_UPLOAD_FILES).map((file) => {
      const relativePath = extractRelativePath(file);
      const uploadFolderPath = extractUploadFolderPath(relativePath);
      return {
        file,
        relativePath,
        uploadFolderPath,
        previewUrl: URL.createObjectURL(file),
        uploadUrl: '',
        fileKey: '',
        groupCode: '',
        uploadedDate: '',
        titleText: file.name,
        descriptionText: '',
        altText: '',
        tagsText: '',
        schemaCustom: {},
        width: null,
        height: null,
        busy: false,
      };
    });

    // 기존 preview 해제
    setCandidates((prev) => {
      for (const p of prev) {
        URL.revokeObjectURL(p.previewUrl);
      }
      return nextCandidates;
    });
    setErrorMsg(null);
    setStep(1);
  };

  const pickFilesFromEvent = (files: FileList | null) => {
    if (!canCreate || busy) return;
    if (!files) return;
    onPickFiles([...files]);
  };

  const onDropFiles = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragActive(false);
    setPickerMenuOpen(false);
    if (!canCreate || busy) return;
    try {
      const dropped = await getDroppedFiles(e);
      onPickFiles(dropped);
    } catch {
      pickFilesFromEvent(e.dataTransfer.files);
    }
  };

  const requestUploadUrls = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const groupCode =
        showGroupNodes && groupSelection !== GROUP_SELECTION_ALL ? groupSelection : undefined;

      const next = [];
      for (const c of candidates) {
        const upload = await requestUploadUrl({
          filename: c.file.name,
          contentType: c.file.type,
          groupCode,
        });
        next.push({
          ...c,
          uploadUrl: upload.uploadUrl,
          fileKey: upload.fileKey,
          groupCode: upload.groupCode,
          uploadedDate: upload.uploadedDate,
        });
      }
      setCandidates(next);
      setStep(2);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '업로드 준비에 실패했습니다.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const measureCandidate = async (file: File, previewUrl: string) => {
    // svg+xml은 이미지 치수 로딩이 환경에 따라 실패할 수 있어 MVP에서는 null 처리
    if (file.type === 'image/svg+xml') return { width: null, height: null };
    const size = await loadImageSize(previewUrl);
    return size ?? { width: null, height: null };
  };

  const patchCandidate = (
    file: File,
    patch: Partial<{
      altText: string;
      tagsText: string;
      titleText: string;
      descriptionText: string;
      schemaCustom: Record<string, unknown>;
    }>,
  ) => {
    setCandidates((prev) => prev.map((x) => (x.file === file ? { ...x, ...patch } : x)));
  };

  const groupedByDirectory = useMemo(() => {
    const map = new Map<string, UploadCandidate[]>();
    for (const c of candidates) {
      const key = c.uploadFolderPath || '.';
      const cur = map.get(key);
      if (cur) {
        cur.push(c);
      } else {
        map.set(key, [c]);
      }
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [candidates]);
  const hoveredCandidate =
    candidates.find((c) => c.relativePath === hoveredRelativePath) ?? candidates[0] ?? null;

  const candidateKeyOf = (c: UploadCandidate) => c.fileKey || c.relativePath;

  useEffect(() => {
    if (isModal && !open) return;
    if (candidates.length === 0) {
      setActiveCandidateKey('');
      return;
    }
    const exists = candidates.some((c) => candidateKeyOf(c) === activeCandidateKey);
    if (!exists) {
      setActiveCandidateKey(candidateKeyOf(candidates[0]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModal, open, candidates]);

  const activeCandidate =
    candidates.find((c) => candidateKeyOf(c) === activeCandidateKey) ?? candidates[0] ?? null;
  const activeIndex = activeCandidate
    ? candidates.findIndex((c) => candidateKeyOf(c) === candidateKeyOf(activeCandidate))
    : -1;

  useEffect(() => {
    if (isModal && !open) return;
    if (!activeCandidate) return;
    const mime = (activeCandidate.file.type || '').trim();
    if (!mime) return;
    if (schemaByMime.has(mime) || schemaLoadErrorByMime.has(mime)) return;
    let cancelled = false;
    void (async () => {
      try {
        const schema = await resolveAssetMetadataSchema({ mimeType: mime });
        if (cancelled) return;
        setSchemaByMime((prev) => {
          const next = new Map(prev);
          next.set(mime, schema);
          return next;
        });
      } catch (e) {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : '스키마를 불러오지 못했습니다.';
        setSchemaLoadErrorByMime((prev) => {
          const next = new Map(prev);
          next.set(mime, msg);
          return next;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModal, open, activeCandidateKey]);

  const editableSchemaFieldsForActive = useMemo(() => {
    if (!activeCandidate) return [];
    const mime = (activeCandidate.file.type || '').trim();
    const schema = schemaByMime.get(mime);
    if (!schema) return [];
    return (schema.fields ?? []).filter((f: AssetMetadataField) => f.readOnly !== true);
  }, [activeCandidate, schemaByMime]);

  const schemaLoadErrorForActive = useMemo(() => {
    if (!activeCandidate) return null;
    const mime = (activeCandidate.file.type || '').trim();
    return schemaLoadErrorByMime.get(mime) ?? null;
  }, [activeCandidate, schemaLoadErrorByMime]);

  const patchActiveSchemaValue = (fieldKey: string, value: unknown) => {
    if (!activeCandidate) return;
    const nextSchemaCustom =
      activeCandidate.schemaCustom == null
        ? { [fieldKey]: value }
        : { ...activeCandidate.schemaCustom, [fieldKey]: value };
    patchCandidate(activeCandidate.file, {
      schemaCustom: nextSchemaCustom,
    });
  };

  const schemaFieldValueOfActive = (fieldKey: string): unknown => {
    if (!activeCandidate) return undefined;
    const entry = Object.entries(activeCandidate.schemaCustom ?? {}).find(([key]) => key === fieldKey);
    return entry?.[1];
  };

  const uploadOneCandidate = async (c: UploadCandidate) => {
    const dims =
      c.width == null || c.height == null
        ? await measureCandidate(c.file, c.previewUrl)
        : { width: c.width, height: c.height };

    const putRes = await fetch(c.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': c.file.type },
      body: c.file,
    });
    if (!putRes.ok) {
      throw new Error(`업로드 실패: ${c.file.name} (${putRes.status})`);
    }

    const checksumSha256 = await sha256HexOfFile(c.file);
    const titleTrim = (c.titleText ?? c.file.name).trim();
    const customMetadata: Record<string, unknown> = {};
    if (c.uploadFolderPath.trim().length > 0) {
      customMetadata[ASSET_CUSTOM_METADATA_KEYS.uploadFolderPath] = c.uploadFolderPath.trim();
    }
    for (const [k, v] of Object.entries(c.schemaCustom ?? {})) {
      if (k.trim().length === 0) continue;
      Object.assign(customMetadata, { [k]: v });
    }

    const body: AssetCreateRequest = {
      fileKey: c.fileKey,
      groupCode: c.groupCode,
      uploadedDate: c.uploadedDate,
      originalName: c.file.name,
      title: titleTrim.length > 0 ? titleTrim.slice(0, 500) : c.file.name,
      description: c.descriptionText?.trim() || undefined,
      mimeType: c.file.type,
      fileSize: c.file.size,
      width: dims.width,
      height: dims.height,
      altText: c.altText.trim(),
      tags: parseTagsInput(c.tagsText),
      checksumSha256,
      technicalMetadata: {},
      customMetadata: Object.keys(customMetadata).length > 0 ? customMetadata : {},
      saveWebpDerivative:
        saveWebpDerivative &&
        c.file.type.startsWith('image/') &&
        !c.file.type.toLowerCase().includes('svg'),
    };

    await createAsset(body);
    return { groupCode: c.groupCode, uploadedDate: c.uploadedDate };
  };

  const doUpload = async () => { // NOSONAR - upload flow includes sequential validation/IO stages
    const ok = await confirmAction(
      `총 ${candidates.length}개 자산을 업로드하시겠습니까?\n업로드 후 자산 메타데이터가 저장됩니다.`,
    );
    if (!ok) {
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!canCreate) throw new Error('업로드 권한이 없습니다.');

      for (const c of candidates) {
        const ok = await validateCandidateSignature(c.file);
        if (!ok) {
          setActiveCandidateKey(candidateKeyOf(c));
          throw new Error(`파일 시그니처 검증에 실패했습니다: ${c.file.name}`);
        }
      }

      const firstMissingAlt = candidates.find((c) => !c.altText.trim());
      if (firstMissingAlt) {
        setActiveCandidateKey(candidateKeyOf(firstMissingAlt));
        throw new Error('대체 텍스트는 필수입니다.');
      }

      // 스키마 기반 required 보조 검증 — 서버가 최종 검증
      for (const c of candidates) {
        const mime = (c.file.type || '').trim();
        if (!mime) continue;
        let schema = schemaByMime.get(mime);
        if (!schema) {
          try {
            const loaded = await resolveAssetMetadataSchema({ mimeType: mime });
            setSchemaByMime((prev) => {
              const next = new Map(prev);
              next.set(mime, loaded);
              return next;
            });
            schema = loaded;
          } catch {
            continue;
          }
        }
        const fields = schema.fields ?? [];
        for (const f of fields) {
          if (f.required !== true) continue;
          const v = Object.entries(c.schemaCustom ?? {}).find(([key]) => key === f.fieldKey)?.[1];
          const meaningful =
            v != null &&
            (typeof v !== 'string' || v.trim().length > 0) &&
            (!Array.isArray(v) || v.length > 0);
          if (!meaningful) {
            setActiveCandidateKey(candidateKeyOf(c));
            throw new Error(`필수 메타데이터가 비어 있습니다: ${f.label || f.fieldKey}`);
          }
        }
      }

      let lastGroupCode = '';
      let lastUploadedDate = '';

      for (const c of candidates) {
        if (!c.uploadUrl || !c.fileKey) {
          await requestUploadUrls();
          break;
        }
        const last = await uploadOneCandidate(c);
        lastGroupCode = last.groupCode;
        lastUploadedDate = last.uploadedDate;
      }

      if (lastGroupCode && lastUploadedDate) {
        onUploadedToDate({ groupCode: lastGroupCode, uploadedDate: lastUploadedDate });
      }
      push({ title: '업로드 완료', variant: 'success' });
      if (isModal) {
        onClose();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '업로드에 실패했습니다.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const validateCandidateSignature = async (file: File): Promise<boolean> => {
    // 1차 방어: 고위험 포맷(PDF/ZIP)의 시그니처를 클라이언트에서 확인한다.
    // 서버는 presigned 업로드 이후 파일 바이너리를 직접 보지 못하므로, 최소한의 선제 차단 목적이다.
    const mime = file.type;
    if (mime !== 'application/pdf' && mime !== 'application/zip') return true;
    const header = await readFileHeader(file, 8);
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
    if (mime === 'application/pdf') {
      // %PDF-
      return (
        header.byteLength >= 5 &&
        view.getUint8(0) === 0x25 &&
        view.getUint8(1) === 0x50 &&
        view.getUint8(2) === 0x44 &&
        view.getUint8(3) === 0x46 &&
        view.getUint8(4) === 0x2d
      );
    }
    // ZIP: PK\x03\x04 / PK\x05\x06 (empty) / PK\x07\x08 (spanned)
    return (
      (header.byteLength >= 4 &&
        view.getUint8(0) === 0x50 &&
        view.getUint8(1) === 0x4b &&
        view.getUint8(2) === 0x03 &&
        view.getUint8(3) === 0x04) ||
      (header.byteLength >= 4 &&
        view.getUint8(0) === 0x50 &&
        view.getUint8(1) === 0x4b &&
        view.getUint8(2) === 0x05 &&
        view.getUint8(3) === 0x06) ||
      (header.byteLength >= 4 &&
        view.getUint8(0) === 0x50 &&
        view.getUint8(1) === 0x4b &&
        view.getUint8(2) === 0x07 &&
        view.getUint8(3) === 0x08)
    );
  };

  const readFileHeader = async (file: File, n: number): Promise<Uint8Array> => {
    const blob = file.slice(0, n);
    const buf = await blob.arrayBuffer();
    return new Uint8Array(buf);
  };

  if (isModal && !open) return null;

  const panelBody = (
    <div className="flex max-h-[min(85vh,46rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="asset-upload-title" className="text-base font-semibold text-slate-900">
              자산 업로드
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {step === 1 ? '1단계: 파일 선택' : '2단계: 메타데이터 입력 후 업로드'}
            </p>
          </div>
          <Button variant="outline" size="sm" className="rounded-lg" onClick={onClose} disabled={busy}>
            <IconX className="mr-1 h-4 w-4" aria-hidden />
            닫기
          </Button>
        </div>

        {errorMsg ? <p className="mt-3 text-sm text-red-600">{errorMsg}</p> : null}

        <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden">
          {step === 1 ? (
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
                    className="block w-full rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setPickerMenuOpen(false);
                      const el = document.getElementById(fileInputId) as HTMLInputElement | null;
                      el?.click();
                    }}
                  >
                    파일 선택
                  </button>
                  <button
                    type="button"
                    className="block w-full rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setPickerMenuOpen(false);
                      const el = document.getElementById(folderInputId) as HTMLInputElement | null;
                      el?.click();
                    }}
                  >
                    폴더 선택 (하위 경로 유지)
                  </button>
                </div>
              </div>

              <button
                type="button"
                className={`mt-2 w-full rounded-xl border-2 border-dashed px-4 py-6 text-center text-sm transition ${
                  dragActive ? 'border-blue-400 bg-blue-50/40 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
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
          ) : (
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
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        title={c.file.name}
                        className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition ${
                          active
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        onClick={() => setActiveCandidateKey(key)}
                        disabled={busy}
                      >
                        <span className="max-w-[12rem] truncate" title={c.file.name}>{c.file.name}</span>
                        {hasAlt ? null : (
                          <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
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
                    disabled={busy || candidates.length <= 1 || activeIndex <= 0}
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
                    disabled={busy || candidates.length <= 1 || activeIndex < 0 || activeIndex >= candidates.length - 1}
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

                    <label className="mt-2 block">
                      <span className="block text-xs font-medium text-slate-800">제목 (기본: 파일명)</span>
                      <Input
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        maxLength={500}
                        value={activeCandidate.titleText}
                        disabled={busy}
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
                            disabled={busy}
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
                        disabled={busy}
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
                        disabled={busy}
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
                        disabled={busy}
                        onChange={(e) => {
                          patchCandidate(activeCandidate.file, { tagsText: e.target.value });
                        }}
                        placeholder="banner, main"
                      />
                    </label>

                    {schemaLoadErrorForActive ? (
                      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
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
                                    disabled={busy}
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
                                    disabled={busy}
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
                                    disabled={busy}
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
                                    disabled={busy}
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
                                    disabled={busy}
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
                                    disabled={busy}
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
                                  disabled={busy}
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

              <div className="shrink-0 mt-4 flex justify-end gap-2 border-t border-slate-200/80 bg-white pt-3">
                <Button variant="outline" className="rounded-lg" disabled={busy} onClick={() => setStep(1)}>
                  <IconChevronLeft className="mr-1 h-4 w-4" aria-hidden />
                  이전
                </Button>
                <Button className="rounded-lg" disabled={busy || !canCreate} onClick={() => void doUpload()}>
                  <IconPlus className="mr-1 h-4 w-4" aria-hidden />
                  {busy ? '업로드 중…' : '업로드'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (!isModal) {
    return (
      <div className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">자산 등록</h2>
          <Link
            href="/admin/assets/list"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            목록으로
          </Link>
        </div>
        {panelBody}
      </div>
    );
  }

  return (
    <ModalShell
      open={open}
      ariaLabelledBy="asset-upload-title"
      onClose={onClose}
      innerClassName="w-[min(100vw-2rem,46rem)]"
    >
      {panelBody}
    </ModalShell>
  );
}

export function AssetUploadDialog(
  props: Omit<Extract<AssetUploadWizardProps, { variant: 'modal' }>, 'variant'>,
) {
  return <AssetUploadWizard variant="modal" {...props} />;
}