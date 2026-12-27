'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import {
  PreviewCenteredStatus,
  PreviewContentLayout,
  PreviewViewportShell,
} from '@/features/content/content/components/PreviewViewportShell';

import {
  type AnyContentBlock,
  ClientContentBlockRenderer,
  parseBlocksFromMetadata,
  sanitizeRichTextHtml,
} from '@sunset/cms-blocks';

type DraftPreviewPayload = {
  title?: string;
  blocks?: unknown;
  updatedAt?: string;
};

type PreviewState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly title: string;
      readonly blocks: AnyContentBlock[];
      readonly updatedAt: string | undefined;
      readonly errorMessage: string | null;
    };

/** localStorage 초안과 서버 저장본 동일 규칙으로 파싱(깨진 블록 드롭·정규화) */
function toBlocks(value: unknown): AnyContentBlock[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return parseBlocksFromMetadata({ blocks: value }) ?? [];
}

function loadDraftFromStorage(draftKey: string | null): Omit<Extract<PreviewState, { status: 'ready' }>, 'status'> {
  if (!draftKey || draftKey.trim().length === 0) {
    return {
      title: '미리보기',
      blocks: [],
      updatedAt: undefined,
      errorMessage: '미리보기 키가 없습니다.',
    };
  }

  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) {
      return {
        title: '미리보기',
        blocks: [],
        updatedAt: undefined,
        errorMessage: '미리보기 데이터가 없습니다. 편집 화면에서 다시 열어주세요.',
      };
    }
    const parsed = JSON.parse(raw) as DraftPreviewPayload;
    const parsedBlocks = toBlocks(parsed.blocks);
    const at = parsed.updatedAt?.trim();
    return {
      title: parsed.title?.trim() || '제목 없음',
      blocks: parsedBlocks,
      updatedAt: at != null && at.length > 0 ? at : undefined,
      errorMessage: null,
    };
  } catch {
    return {
      title: '미리보기',
      blocks: [],
      updatedAt: undefined,
      errorMessage: '미리보기 데이터를 읽는 중 오류가 발생했습니다.',
    };
  }
}

export default function EditorPreviewPage() {
  const searchParams = useSearchParams();
  const draftKey = searchParams?.get('draftKey') ?? null;

  /** SSR·첫 클라 페인트와 동일한 트리 유지 — localStorage는 마운트 후에만 읽음(하이드레이션 불일치 방지) */
  const [state, setState] = useState<PreviewState>({ status: 'loading' });

  useEffect(() => {
    const loaded = loadDraftFromStorage(draftKey);
    setState({ status: 'ready', ...loaded });
  }, [draftKey]);

  useEffect(() => {
    if (state.status !== 'ready') {
      return;
    }
    document.title = state.title?.trim() || '미리보기';
  }, [state]);

  let body: ReactNode;
  if (state.status === 'loading') {
    body = (
      <PreviewCenteredStatus aria-busy>
        미리보기를 불러오는 중…
      </PreviewCenteredStatus>
    );
  } else if (state.errorMessage) {
    body = <PreviewCenteredStatus>{state.errorMessage}</PreviewCenteredStatus>;
  } else {
    body = (
      <PreviewContentLayout>
        <ClientContentBlockRenderer blocks={state.blocks} sanitizeHtml={sanitizeRichTextHtml} />
      </PreviewContentLayout>
    );
  }

  return (
    <PreviewViewportShell>
      {body}
    </PreviewViewportShell>
  );
}
