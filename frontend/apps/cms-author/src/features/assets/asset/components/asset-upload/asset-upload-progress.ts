'use client';

/**
 * 자산 대량 업로드 진행률 모델과 스토리지 PUT 전송.
 *
 * `fetch`는 업로드 바이트 진행률을 제공하지 않으므로 `XMLHttpRequest`의
 * `upload.onprogress`로 파일별 전송 바이트를 측정한다. 상태는 후보(candidateId)별로
 * 보관해 부분 실패 시 성공분은 유지하고 실패분만 다시 시도할 수 있게 한다.
 */

export type UploadFileStatus = 'pending' | 'uploading' | 'success' | 'failed';

export type UploadProgressEntry = {
  status: UploadFileStatus;
  /** 전송 완료로 측정된 바이트. 성공 시 totalBytes와 같다. */
  loadedBytes: number;
  totalBytes: number;
  errorMessage: string | null;
  /** 지금까지 시도한 횟수(최초 업로드 1, 재시도마다 +1). */
  attempts: number;
};

export const UPLOAD_STATUS_LABEL: Record<UploadFileStatus, string> = {
  pending: '대기',
  uploading: '업로드 중',
  success: '성공',
  failed: '실패',
};

export function initialUploadProgress(totalBytes: number): UploadProgressEntry {
  return {
    status: 'pending',
    loadedBytes: 0,
    totalBytes: Math.max(0, totalBytes),
    errorMessage: null,
    attempts: 0,
  };
}

/** 0~100 정수 퍼센트. totalBytes가 0인 파일은 성공했을 때만 100으로 본다. */
export function uploadPercent(
  entry: Pick<UploadProgressEntry, 'status' | 'loadedBytes' | 'totalBytes'>,
): number {
  if (entry.status === 'success') return 100;
  if (entry.totalBytes <= 0) return 0;
  const ratio = entry.loadedBytes / entry.totalBytes;
  return Math.min(100, Math.max(0, Math.floor(ratio * 100)));
}

export type UploadProgressSummary = {
  totalCount: number;
  pendingCount: number;
  uploadingCount: number;
  successCount: number;
  failedCount: number;
  loadedBytes: number;
  totalBytes: number;
  /** 바이트 기준 전체 진행률(0~100). 파일이 없으면 0. */
  percent: number;
  /** 한 번이라도 업로드를 시작했는지(진행률 패널 표시 여부). */
  started: boolean;
  allSuccess: boolean;
};

export function summarizeUploadProgress(
  entries: readonly UploadProgressEntry[],
): UploadProgressSummary {
  const summary: UploadProgressSummary = {
    totalCount: entries.length,
    pendingCount: 0,
    uploadingCount: 0,
    successCount: 0,
    failedCount: 0,
    loadedBytes: 0,
    totalBytes: 0,
    percent: 0,
    started: false,
    allSuccess: entries.length > 0,
  };
  for (const entry of entries) {
    summary.totalBytes += entry.totalBytes;
    // 실패 파일은 마지막으로 측정된 전송 바이트를 유지해 전체 바가 뒤로 튀지 않게 한다.
    summary.loadedBytes += Math.min(
      Math.max(0, entry.loadedBytes),
      entry.totalBytes,
    );
    switch (entry.status) {
      case 'pending':
        summary.pendingCount += 1;
        summary.allSuccess = false;
        break;
      case 'uploading':
        summary.uploadingCount += 1;
        summary.started = true;
        summary.allSuccess = false;
        break;
      case 'success':
        summary.successCount += 1;
        summary.started = true;
        break;
      case 'failed':
        summary.failedCount += 1;
        summary.started = true;
        summary.allSuccess = false;
        break;
    }
  }
  if (summary.totalBytes > 0) {
    summary.percent = Math.min(
      100,
      Math.max(0, Math.floor((summary.loadedBytes / summary.totalBytes) * 100)),
    );
  } else if (summary.allSuccess) {
    summary.percent = 100;
  }
  return summary;
}

export type PutFileWithProgressArgs = {
  uploadUrl: string;
  file: File;
  onProgress: (loadedBytes: number, totalBytes: number) => void;
  /** 테스트에서 가짜 XHR을 주입하기 위한 팩토리. 기본값은 실제 XMLHttpRequest. */
  createXhr?: () => XMLHttpRequest;
};

/**
 * presigned URL로 파일을 PUT하며 전송 바이트를 콜백으로 알린다.
 * 2xx가 아니면 상태 코드를 담은 오류로 reject한다(기존 fetch PUT과 동일 문구).
 */
export function putFileWithProgress({
  uploadUrl,
  file,
  onProgress,
  createXhr = () => new XMLHttpRequest(),
}: PutFileWithProgressArgs): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = createXhr();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (event) => {
      const total =
        event.lengthComputable && event.total > 0 ? event.total : file.size;
      onProgress(Math.min(event.loaded, total), total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(file.size, file.size);
        resolve();
      } else {
        reject(new Error(`업로드 실패: ${file.name} (${xhr.status})`));
      }
    };
    xhr.onerror = () =>
      reject(new Error(`업로드 실패: ${file.name} (네트워크 오류)`));
    xhr.onabort = () =>
      reject(new Error(`업로드가 중단되었습니다: ${file.name}`));
    xhr.ontimeout = () =>
      reject(new Error(`업로드 시간이 초과되었습니다: ${file.name}`));
    xhr.send(file);
  });
}
