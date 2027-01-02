'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */
import { useEffect, useState } from 'react';

import { type AssetMetadataSchemaResolve, requestUploadUrl } from '@/features/assets/asset/services/assets';
import { useToast } from '@/shared/components/toast/ToastProvider';

import { extractRelativePath, extractUploadFolderPath, getDroppedFiles, GROUP_SELECTION_ALL, loadImageSize,MAX_UPLOAD_FILES, UploadCandidate, validatePickedFiles } from './asset-upload-files';
import { initialUploadProgress, type UploadProgressEntry } from './asset-upload-progress';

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

export function useAssetUploadWizardState(props: AssetUploadWizardProps) {
  const { push } = useToast();
  const isModal = props.variant === 'modal';
  const open = isModal ? props.open : true;
  const onClose = isModal ? props.onClose : () => {};
  const { canCreate, groupSelection, showGroupNodes, onUploadedToDate } = props;

  // 파일 후보(업로드 대상) 상태
  const [step, setStep] = useState<1 | 2>(1);
  const [candidates, setCandidates] = useState<UploadCandidate[]>([]);
  // 후보별 업로드 진행률(candidateId → 상태·전송 바이트). 부분 실패 시 성공분을 유지한다.
  const [uploadProgressById, setUploadProgressById] = useState<Readonly<Record<string, UploadProgressEntry>>>({});
  const [activeCandidateKey, setActiveCandidateKey] = useState<string>('');
  const [schemaByMime, setSchemaByMime] = useState<ReadonlyMap<string, AssetMetadataSchemaResolve>>(new Map());
  const [schemaLoadErrorByMime, setSchemaLoadErrorByMime] = useState<ReadonlyMap<string, string>>(new Map());

  useEffect(() => {
    if (isModal && !open) return;
    setStep(1);
    setCandidates([]);
    setUploadProgressById({});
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
        candidateId: crypto.randomUUID(),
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
    setUploadProgressById(
      Object.fromEntries(nextCandidates.map((c) => [c.candidateId, initialUploadProgress(c.file.size)])),
    );
    setErrorMsg(null);
    setStep(1);
  };

  const patchUploadProgress = (candidateId: string, patch: Partial<UploadProgressEntry>) => {
    setUploadProgressById((prev) => {
      // eslint-disable-next-line security/detect-object-injection -- candidateId는 내부 생성 UUID다.
      const current = prev[candidateId];
      if (!current) return prev;
      return { ...prev, [candidateId]: { ...current, ...patch } };
    });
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
          fileSize: c.file.size,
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

  return { step, setStep, candidates, setCandidates, uploadProgressById, patchUploadProgress, activeCandidateKey, setActiveCandidateKey, schemaByMime, setSchemaByMime, schemaLoadErrorByMime, setSchemaLoadErrorByMime, busy, setBusy, saveWebpDerivative, setSaveWebpDerivative, errorMsg, setErrorMsg, dragActive, setDragActive, pickerMenuOpen, setPickerMenuOpen, hoveredRelativePath, setHoveredRelativePath, push, canCreate, groupSelection, showGroupNodes, onUploadedToDate, isModal, open, onClose, fileInputId, folderInputId, onPickFiles, pickFilesFromEvent, onDropFiles, requestUploadUrls, measureCandidate, patchCandidate };
}
