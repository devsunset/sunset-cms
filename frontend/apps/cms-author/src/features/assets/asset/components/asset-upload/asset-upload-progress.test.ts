import { describe, expect, it, vi } from 'vitest';

import {
  initialUploadProgress,
  putFileWithProgress,
  summarizeUploadProgress,
  uploadPercent,
  type UploadProgressEntry,
} from './asset-upload-progress';

function entry(overrides: Partial<UploadProgressEntry>): UploadProgressEntry {
  return { ...initialUploadProgress(1000), ...overrides };
}

describe('uploadPercent', () => {
  it('전송 바이트 비율을 정수 퍼센트로 계산한다', () => {
    expect(
      uploadPercent(entry({ status: 'uploading', loadedBytes: 250 })),
    ).toBe(25);
    expect(uploadPercent(entry({ status: 'pending', loadedBytes: 0 }))).toBe(0);
    expect(
      uploadPercent(entry({ status: 'uploading', loadedBytes: 999 })),
    ).toBe(99);
  });

  it('성공은 100, 바이트 초과·0바이트 파일도 안전하게 처리한다', () => {
    expect(uploadPercent(entry({ status: 'success', loadedBytes: 10 }))).toBe(
      100,
    );
    expect(
      uploadPercent(entry({ status: 'uploading', loadedBytes: 5000 })),
    ).toBe(100);
    expect(
      uploadPercent({ status: 'uploading', loadedBytes: 0, totalBytes: 0 }),
    ).toBe(0);
    expect(
      uploadPercent({ status: 'success', loadedBytes: 0, totalBytes: 0 }),
    ).toBe(100);
  });
});

describe('summarizeUploadProgress', () => {
  it('파일이 없으면 시작 전 상태다', () => {
    const summary = summarizeUploadProgress([]);
    expect(summary.started).toBe(false);
    expect(summary.allSuccess).toBe(false);
    expect(summary.percent).toBe(0);
  });

  it('전체 진행률은 파일 개수가 아니라 바이트 가중으로 계산한다', () => {
    const summary = summarizeUploadProgress([
      entry({ status: 'success', loadedBytes: 1000, totalBytes: 1000 }),
      entry({ status: 'uploading', loadedBytes: 1000, totalBytes: 9000 }),
    ]);
    expect(summary.loadedBytes).toBe(2000);
    expect(summary.totalBytes).toBe(10000);
    expect(summary.percent).toBe(20);
    expect(summary.successCount).toBe(1);
    expect(summary.uploadingCount).toBe(1);
  });

  it('부분 실패 시 성공·실패 개수를 분리하고 실패 바이트를 유지한다', () => {
    const summary = summarizeUploadProgress([
      entry({ status: 'success', loadedBytes: 1000 }),
      entry({
        status: 'failed',
        loadedBytes: 400,
        errorMessage: '업로드 실패',
      }),
      entry({ status: 'pending', loadedBytes: 0 }),
    ]);
    expect(summary.successCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.pendingCount).toBe(1);
    expect(summary.allSuccess).toBe(false);
    expect(summary.percent).toBe(46);
  });

  it('전부 성공하면 100%다', () => {
    const summary = summarizeUploadProgress([
      entry({ status: 'success', loadedBytes: 1000 }),
      entry({ status: 'success', loadedBytes: 0, totalBytes: 0 }),
    ]);
    expect(summary.allSuccess).toBe(true);
    expect(summary.percent).toBe(100);
  });
});

type FakeXhr = {
  upload: { onprogress: ((event: ProgressEvent) => void) | null };
  status: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
  ontimeout: (() => void) | null;
  open: ReturnType<typeof vi.fn>;
  setRequestHeader: ReturnType<typeof vi.fn>;
  send: ReturnType<typeof vi.fn>;
};

function fakeXhr(): FakeXhr {
  return {
    upload: { onprogress: null },
    status: 200,
    onload: null,
    onerror: null,
    onabort: null,
    ontimeout: null,
    open: vi.fn(),
    setRequestHeader: vi.fn(),
    send: vi.fn(),
  };
}

describe('putFileWithProgress', () => {
  const file = new File(['x'.repeat(1000)], 'photo.png', { type: 'image/png' });

  it('XHR upload progress를 바이트 단위로 전달하고 완료 시 100%를 알린다', async () => {
    const xhr = fakeXhr();
    xhr.send = vi.fn(() => {
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 250,
        total: 1000,
      } as ProgressEvent);
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 750,
        total: 1000,
      } as ProgressEvent);
      xhr.status = 200;
      xhr.onload?.();
    });
    const onProgress = vi.fn();
    await putFileWithProgress({
      uploadUrl: 'https://storage.example/put',
      file,
      onProgress,
      createXhr: () => xhr as unknown as XMLHttpRequest,
    });
    expect(xhr.open).toHaveBeenCalledWith(
      'PUT',
      'https://storage.example/put',
      true,
    );
    expect(xhr.setRequestHeader).toHaveBeenCalledWith(
      'Content-Type',
      'image/png',
    );
    expect(onProgress.mock.calls).toEqual([
      [250, 1000],
      [750, 1000],
      [1000, 1000],
    ]);
  });

  it('lengthComputable이 아니면 파일 크기를 전체 바이트로 쓴다', async () => {
    const xhr = fakeXhr();
    xhr.send = vi.fn(() => {
      xhr.upload.onprogress?.({
        lengthComputable: false,
        loaded: 500,
        total: 0,
      } as ProgressEvent);
      xhr.onload?.();
    });
    const onProgress = vi.fn();
    await putFileWithProgress({
      uploadUrl: 'https://storage.example/put',
      file,
      onProgress,
      createXhr: () => xhr as unknown as XMLHttpRequest,
    });
    expect(onProgress).toHaveBeenCalledWith(500, 1000);
  });

  it('2xx가 아니면 상태 코드를 담은 오류로 실패한다', async () => {
    const xhr = fakeXhr();
    xhr.send = vi.fn(() => {
      xhr.status = 403;
      xhr.onload?.();
    });
    await expect(
      putFileWithProgress({
        uploadUrl: 'https://storage.example/put',
        file,
        onProgress: vi.fn(),
        createXhr: () => xhr as unknown as XMLHttpRequest,
      }),
    ).rejects.toThrow('업로드 실패: photo.png (403)');
  });

  it('네트워크 오류도 파일명을 담은 오류로 실패한다', async () => {
    const xhr = fakeXhr();
    xhr.send = vi.fn(() => xhr.onerror?.());
    await expect(
      putFileWithProgress({
        uploadUrl: 'https://storage.example/put',
        file,
        onProgress: vi.fn(),
        createXhr: () => xhr as unknown as XMLHttpRequest,
      }),
    ).rejects.toThrow('업로드 실패: photo.png (네트워크 오류)');
  });
});
