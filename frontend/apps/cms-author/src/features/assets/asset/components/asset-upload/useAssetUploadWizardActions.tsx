'use client';

/**
 * 자산 업로드 위저드(모달/드로어에서 사용).
 *
 * 흐름: 저장소(`groupCode`) 선택 → 파일 선택(드래그·폴더) → `requestUploadUrl` 후 스토리지 PUT
 * → 메타와 함께 `createAsset`. 허용 형식·크기는 `asset-upload-policy`로 선검증.
 * `GROUP_SELECTION_ALL`은 목록 페이지와 동일하게 “전체 저장소” 의미.
 */
import { useEffect, useMemo } from 'react';

import { parseTagsInput } from '@/features/assets/asset/lib/asset-metadata-ui';
import { type AssetMetadataField, createAsset, resolveAssetMetadataSchema } from '@/features/assets/asset/services/assets';
import { ASSET_CUSTOM_METADATA_KEYS, type AssetCreateRequest } from '@/features/assets/asset/types/asset';
import { confirmAction } from '@/shared/lib/confirm-action';

import { sha256HexOfFile, UploadCandidate } from './asset-upload-files';
import { useAssetUploadWizardState } from './useAssetUploadWizardState';

export function useAssetUploadWizardActions(state: ReturnType<typeof useAssetUploadWizardState>) {
  const { candidates, activeCandidateKey, setActiveCandidateKey, schemaByMime, setSchemaByMime, schemaLoadErrorByMime, setSchemaLoadErrorByMime, setBusy, saveWebpDerivative, setErrorMsg, hoveredRelativePath, push, canCreate, onUploadedToDate, isModal, open, onClose, requestUploadUrls, measureCandidate, patchCandidate } = state;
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

  return { groupedByDirectory, hoveredCandidate, candidateKeyOf, activeCandidate, activeIndex, editableSchemaFieldsForActive, schemaLoadErrorForActive, patchActiveSchemaValue, schemaFieldValueOfActive, uploadOneCandidate, doUpload, validateCandidateSignature, readFileHeader };
}
