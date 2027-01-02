import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UploadCandidate } from './asset-upload-files';
import { useAssetUploadWizardActions } from './useAssetUploadWizardActions';
import { useAssetUploadWizardState } from './useAssetUploadWizardState';

import { act, renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  createAsset: vi.fn(async () => ({})),
  requestUploadUrl: vi.fn(async (params: { filename: string }) => ({
    uploadUrl: `https://storage.example/retry/${params.filename}`,
    fileKey: `retry/${params.filename}`,
    groupCode: 'GROUP',
    deptCode: null,
    uploadedDate: '2027-01-02',
  })),
  resolveAssetMetadataSchema: vi.fn(async () => ({ fields: [] })),
  confirmAction: vi.fn(async () => true),
  push: vi.fn(),
}));

vi.mock('@/features/assets/asset/services/assets', () => ({
  createAsset: mocks.createAsset,
  requestUploadUrl: mocks.requestUploadUrl,
  resolveAssetMetadataSchema: mocks.resolveAssetMetadataSchema,
}));
vi.mock('@/shared/lib/confirm-action', () => ({
  confirmAction: mocks.confirmAction,
}));
vi.mock('@/shared/components/toast/ToastProvider', () => ({
  useToast: () => ({ push: mocks.push }),
}));

/** 파일명별로 PUT 성공 여부를 바꿀 수 있는 가짜 XMLHttpRequest. */
const putBehavior = new Map<string, number>();
const putCountByFile = new Map<string, number>();

class FakeXMLHttpRequest {
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
    onprogress: null,
  };
  status = 200;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  open() {}
  setRequestHeader() {}
  send(file: File) {
    putCountByFile.set(file.name, (putCountByFile.get(file.name) ?? 0) + 1);
    this.upload.onprogress?.({
      lengthComputable: true,
      loaded: Math.floor(file.size / 2),
      total: file.size,
    } as ProgressEvent);
    this.status = putBehavior.get(file.name) ?? 200;
    this.onload?.();
  }
}

function candidate(name: string, size: number): UploadCandidate {
  const file = new File(['x'.repeat(size)], name, { type: 'image/png' });
  return {
    candidateId: `id-${name}`,
    file,
    relativePath: name,
    uploadFolderPath: '',
    previewUrl: 'blob:preview',
    uploadUrl: `https://storage.example/first/${name}`,
    fileKey: `first/${name}`,
    groupCode: 'GROUP',
    uploadedDate: '2027-01-02',
    titleText: name,
    descriptionText: '',
    altText: '대체 텍스트',
    tagsText: '',
    schemaCustom: {},
    width: 10,
    height: 10,
    busy: false,
  };
}

function renderWizard() {
  return renderHook(() => {
    const state = useAssetUploadWizardState({
      variant: 'page',
      canCreate: true,
      groupSelection: 'ALL',
      showGroupNodes: false,
      onUploadedToDate: vi.fn(),
    });
    const actions = useAssetUploadWizardActions(state);
    return { ...state, ...actions };
  });
}

describe('자산 대량 업로드 부분 실패와 재시도', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    putBehavior.clear();
    putCountByFile.clear();
    vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('한 파일이 실패해도 나머지는 성공으로 유지되고, 재시도는 실패분만 다시 올린다', async () => {
    putBehavior.set('b.png', 500);
    const { result } = renderWizard();
    const a = candidate('a.png', 1000);
    const b = candidate('b.png', 2000);
    // 진행률 초기값은 파일 선택(onPickFiles) 시점에 채워진다.
    act(() => {
      result.current.onPickFiles([a.file, b.file]);
    });
    act(() => {
      result.current.setCandidates((prev) =>
        prev.map((c) => ({
          ...c,
          uploadUrl: `https://storage.example/first/${c.file.name}`,
          fileKey: `first/${c.file.name}`,
          groupCode: 'GROUP',
          uploadedDate: '2027-01-02',
          altText: '대체 텍스트',
          width: 10,
          height: 10,
        })),
      );
    });

    await act(async () => {
      await result.current.doUpload();
    });

    const afterFirst = result.current.candidates.map((c) =>
      result.current.progressOf(c),
    );
    expect(afterFirst.map((e) => e.status)).toEqual(['success', 'failed']);
    expect(afterFirst[0].loadedBytes).toBe(1000);
    expect(afterFirst[1].errorMessage).toContain('업로드 실패: b.png (500)');
    expect(result.current.uploadSummary.successCount).toBe(1);
    expect(result.current.uploadSummary.failedCount).toBe(1);
    expect(mocks.createAsset).toHaveBeenCalledTimes(1);
    expect(result.current.errorMsg).toContain('실패한 파일만 다시 시도');

    // 재시도에서는 실패 파일만 새 presigned URL로 다시 올리고 성공분은 건드리지 않는다.
    putBehavior.set('b.png', 200);
    await act(async () => {
      await result.current.retryFailedUploads();
    });

    const afterRetry = result.current.candidates.map((c) =>
      result.current.progressOf(c),
    );
    expect(afterRetry.map((e) => e.status)).toEqual(['success', 'success']);
    expect(afterRetry[1].attempts).toBe(2);
    expect(result.current.uploadSummary.allSuccess).toBe(true);
    expect(result.current.uploadSummary.percent).toBe(100);
    expect(putCountByFile.get('a.png')).toBe(1);
    expect(putCountByFile.get('b.png')).toBe(2);
    expect(mocks.requestUploadUrl).toHaveBeenCalledTimes(1);
    expect(mocks.requestUploadUrl).toHaveBeenCalledWith(
      expect.objectContaining({ filename: 'b.png' }),
    );
    expect(mocks.createAsset).toHaveBeenCalledTimes(2);
    expect(mocks.createAsset).toHaveBeenLastCalledWith(
      expect.objectContaining({ fileKey: 'retry/b.png' }),
    );
  });
});
