import { describe, expect, it, vi } from 'vitest';

import type { UploadCandidate } from './asset-upload-files';
import {
  initialUploadProgress,
  summarizeUploadProgress,
  type UploadProgressEntry,
} from './asset-upload-progress';
import { AssetUploadProgressPanel } from './AssetUploadProgressPanel';

import { fireEvent, render, screen } from '@testing-library/react';

function candidate(name: string, size: number): UploadCandidate {
  return {
    candidateId: `id-${name}`,
    file: new File(['x'.repeat(size)], name, { type: 'image/png' }),
    relativePath: name,
    uploadFolderPath: '',
    previewUrl: 'blob:preview',
    uploadUrl: '',
    fileKey: '',
    groupCode: '',
    uploadedDate: '',
    titleText: name,
    descriptionText: '',
    altText: '대체 텍스트',
    tagsText: '',
    schemaCustom: {},
    width: null,
    height: null,
    busy: false,
  };
}

function renderPanel(
  entries: Record<string, UploadProgressEntry>,
  busy = false,
) {
  const candidates = [candidate('a.png', 1000), candidate('b.png', 2000)];
  const onRetryOne = vi.fn();
  const onRetryFailed = vi.fn();
  const summary = summarizeUploadProgress(
    candidates.map((c) => entries[c.candidateId]),
  );
  render(
    <AssetUploadProgressPanel
      candidates={candidates}
      progressOf={(c) => entries[c.candidateId]}
      summary={summary}
      busy={busy}
      canCreate
      onRetryOne={onRetryOne}
      onRetryFailed={onRetryFailed}
    />,
  );
  return { candidates, onRetryOne, onRetryFailed };
}

describe('AssetUploadProgressPanel', () => {
  it('업로드 시작 전에는 표시하지 않는다', () => {
    renderPanel({
      'id-a.png': initialUploadProgress(1000),
      'id-b.png': initialUploadProgress(2000),
    });
    expect(screen.queryByLabelText('업로드 진행률')).not.toBeInTheDocument();
  });

  it('전체·파일별 진행률과 상태를 보여주고 실패 파일 재시도를 호출한다', () => {
    const { candidates, onRetryOne, onRetryFailed } = renderPanel({
      'id-a.png': {
        ...initialUploadProgress(1000),
        status: 'success',
        loadedBytes: 1000,
        attempts: 1,
      },
      'id-b.png': {
        ...initialUploadProgress(2000),
        status: 'failed',
        loadedBytes: 1000,
        attempts: 1,
        errorMessage: '업로드 실패: b.png (500)',
      },
    });

    expect(
      screen.getByText(/전체 진행률 66% · 성공 1\/2 · 실패 1/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: '전체 업로드 진행률' }),
    ).toHaveAttribute('aria-valuenow', '66');
    expect(
      screen.getByRole('progressbar', { name: 'a.png 업로드 진행률' }),
    ).toHaveAttribute('aria-valuenow', '100');
    expect(
      screen.getByRole('progressbar', { name: 'b.png 업로드 진행률' }),
    ).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByText('업로드 실패: b.png (500)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'b.png 다시 시도' }));
    expect(onRetryOne).toHaveBeenCalledWith(candidates[1]);

    fireEvent.click(
      screen.getByRole('button', { name: /실패한 파일 1개 다시 시도/ }),
    );
    expect(onRetryFailed).toHaveBeenCalledTimes(1);
  });

  it('업로드 중에는 재시도 버튼을 비활성화한다', () => {
    renderPanel(
      {
        'id-a.png': {
          ...initialUploadProgress(1000),
          status: 'uploading',
          loadedBytes: 500,
          attempts: 1,
        },
        'id-b.png': {
          ...initialUploadProgress(2000),
          status: 'failed',
          attempts: 1,
        },
      },
      true,
    );
    expect(
      screen.getByRole('button', { name: 'b.png 다시 시도' }),
    ).toBeDisabled();
    expect(screen.getByText(/업로드 중 1/)).toBeInTheDocument();
  });
});
