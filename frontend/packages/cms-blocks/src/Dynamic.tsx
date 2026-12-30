'use client';

import {
  type ComponentType,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { sunsetBlockClassName } from './publish/block-root';
import type { AnyStudioBlock } from './manifest';
import { getBlockDefinition } from './registry';
import type { BlockEditorProps, BlockViewProps } from './types';

type GenericView = ComponentType<BlockViewProps<unknown>>;
type GenericEditor = ComponentType<BlockEditorProps<unknown>>;
const viewComponentCache = new Map<string, GenericView>();
const editorComponentCache = new Map<string, GenericEditor>();

function toErrorInfo(
  err: unknown,
): Readonly<{ message: string; stack?: string }> {
  if (err instanceof Error) {
    return { message: err.message || err.name || 'unknown', stack: err.stack };
  }
  if (typeof err === 'string') {
    return { message: err };
  }
  try {
    return { message: JSON.stringify(err) };
  } catch {
    return { message: 'unknown' };
  }
}

function isLikelyChunkLoadError(err: unknown): boolean {
  const { message } = toErrorInfo(err);
  return /chunkloaderror|loading chunk|failed to fetch dynamically imported module/i.test(
    message,
  );
}

function maybeReloadOnceForChunkError(
  kind: 'view' | 'editor',
  type: string,
  err: unknown,
): boolean {
  if (!isLikelyChunkLoadError(err)) return false;
  try {
    const key = `cms-blocks:chunk-error-reload:${kind}:${type}`;
    if (globalThis.sessionStorage?.getItem(key) === '1') return false;
    globalThis.sessionStorage?.setItem(key, '1');
    globalThis.location?.reload();
    return true;
  } catch {
    return false;
  }
}

type CmsBlockViewProps = Readonly<{
  block: AnyStudioBlock;
  loadingFallback?: ReactNode;
  missingFallback?: ReactNode;
}>;

export function CmsBlockView({
  block,
  loadingFallback = null,
  missingFallback = null,
}: CmsBlockViewProps) {
  const definition = useMemo(
    () => getBlockDefinition(block.type),
    [block.type],
  );
  const [View, setView] = useState<GenericView | null>(
    () => viewComponentCache.get(block.type) ?? null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (definition == null) {
      setView(null);
      setLoadError(null);
      return () => {
        active = false;
      };
    }
    const cached = viewComponentCache.get(block.type);
    if (cached != null) {
      setView(() => cached);
      setLoadError(null);
      return () => {
        active = false;
      };
    }
    setView(null);
    setLoadError(null);
    (async () => {
      try {
        const component = await definition.loadView();
        if (active) {
          const loaded = component as GenericView;
          viewComponentCache.set(block.type, loaded);
          setView(() => loaded);
          setLoadError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setView(null);
          if (maybeReloadOnceForChunkError('view', block.type, err)) return;
          const info = toErrorInfo(err);
          console.error(
            '[CmsBlockView] loadView failed',
            block.type,
            info.message,
          );
          if (info.stack) console.error(info.stack);
          setLoadError(`${block.type}: ${info.message}`);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [block.type, definition]);

  if (definition == null) {
    return <>{missingFallback}</>;
  }
  if (View == null) {
    if (loadError != null) {
      return (
        <>
          {missingFallback ?? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              뷰를 불러오지 못했습니다. ({loadError})
            </div>
          )}
        </>
      );
    }
    return <>{loadingFallback}</>;
  }
  return (
    <div
      className={sunsetBlockClassName(block.type)}
      data-sunset-block={block.type}
    >
      <View blockId={block.id} data={definition.parseData(block.data)} />
    </div>
  );
}

type CmsBlockEditorProps = Readonly<{
  block: AnyStudioBlock;
  draftData: unknown;
  onChange: (next: unknown) => void;
  loadingFallback?: ReactNode;
  missingFallback?: ReactNode;
}>;

export function CmsBlockEditor({
  block,
  draftData,
  onChange,
  loadingFallback = null,
  missingFallback = null,
}: CmsBlockEditorProps) {
  const definition = useMemo(
    () => getBlockDefinition(block.type),
    [block.type],
  );
  const [Editor, setEditor] = useState<GenericEditor | null>(
    () => editorComponentCache.get(block.type) ?? null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (definition == null) {
      setEditor(null);
      setLoadError(null);
      return () => {
        active = false;
      };
    }
    const cached = editorComponentCache.get(block.type);
    if (cached != null) {
      setEditor(() => cached);
      setLoadError(null);
      return () => {
        active = false;
      };
    }
    setEditor(null);
    setLoadError(null);
    (async () => {
      try {
        const component = await definition.loadEditor();
        if (active) {
          const loaded = component as GenericEditor;
          editorComponentCache.set(block.type, loaded);
          setEditor(() => loaded);
          setLoadError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setEditor(null);
          if (maybeReloadOnceForChunkError('editor', block.type, err)) return;
          const info = toErrorInfo(err);
          console.error(
            '[CmsBlockEditor] loadEditor failed',
            block.type,
            info.message,
          );
          if (info.stack) console.error(info.stack);
          setLoadError(`${block.type}: ${info.message}`);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [block.type, definition]);

  if (definition == null) {
    return <>{missingFallback}</>;
  }
  if (Editor == null) {
    if (loadError != null) {
      return (
        <>
          {missingFallback ?? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              에디터를 불러오지 못했습니다. ({loadError}) 새로고침 후 다시
              시도해 주세요.
            </div>
          )}
        </>
      );
    }
    return <>{loadingFallback}</>;
  }
  return (
    <Editor
      data={definition.parseData(draftData)}
      onChange={(next) => {
        onChange(next);
      }}
    />
  );
}
