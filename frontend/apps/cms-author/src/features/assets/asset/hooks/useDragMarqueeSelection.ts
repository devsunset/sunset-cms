import { useEffect, useRef, useState } from 'react';

type Point = Readonly<{ x: number; y: number }>;
type Rect = Readonly<{ left: number; top: number; right: number; bottom: number }>;

function rectFromPoints(a: Point, b: Point): Rect {
  const left = Math.min(a.x, b.x);
  const right = Math.max(a.x, b.x);
  const top = Math.min(a.y, b.y);
  const bottom = Math.max(a.y, b.y);
  return { left, right, top, bottom };
}

function intersects(a: Rect, b: Rect): boolean {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

function clampToContainer(r: Rect, container: DOMRect): Rect {
  return {
    left: Math.max(container.left, Math.min(container.right, r.left)),
    right: Math.max(container.left, Math.min(container.right, r.right)),
    top: Math.max(container.top, Math.min(container.bottom, r.top)),
    bottom: Math.max(container.top, Math.min(container.bottom, r.bottom)),
  };
}

function rectToStyle(r: Rect, container: DOMRect) {
  const left = r.left - container.left;
  const top = r.top - container.top;
  const width = Math.max(0, r.right - r.left);
  const height = Math.max(0, r.bottom - r.top);
  return { left, top, width, height };
}

export type DragMarqueeSelectionResult = Readonly<{
  /** 컨테이너에 바인딩할 ref */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** 마퀴 선택 중인지 */
  isMarqueeing: boolean;
  /** 컨테이너 내부 기준 overlay 스타일(absolute) */
  overlayStyle: Readonly<{ left: number; top: number; width: number; height: number }> | null;
  /** 마퀴가 방금 끝났는지(클릭 오동작 방지용) */
  suppressClick: boolean;
}>;

/**
 * 그리드/리스트 컨테이너에서 드래그(마퀴)로 선택할 수 있게 하는 훅.
 *
 * - `data-asset-id="<number>"`가 있는 요소들을 선택 후보로 본다.
 * - 드래그 시작 임계값(thresholdPx) 이상 이동할 때만 마퀴로 간주한다.
 * - Ctrl/Meta 키가 눌린 상태로 드래그하면 기존 선택과 union한다.
 *
 * 포인터 캡처는 **임계값 이상 이동한 뒤에만** 걸어, 단순 클릭(특히 Ctrl/Cmd+클릭 토글)이
 * 카드의 `click`까지 도달하도록 한다.
 */
export function useDragMarqueeSelection(params: Readonly<{
  enabled: boolean;
  selectedIds: ReadonlySet<number>;
  setSelectedIds: (next: ReadonlySet<number>) => void;
  thresholdPx?: number;
  itemSelector?: string;
}>): DragMarqueeSelectionResult {
  const { enabled, selectedIds, setSelectedIds } = params;
  const thresholdPx = params.thresholdPx ?? 6;
  const itemSelector = params.itemSelector ?? '[data-asset-id]';

  const containerRef = useRef<HTMLDivElement>(null);
  const [marqueeing, setMarqueeing] = useState(false);
  const startRef = useRef<Point | null>(null);
  const lastRef = useRef<Point | null>(null);
  const unionModeRef = useRef(false);
  const marqueeingRef = useRef(false);
  const selectedIdsRef = useRef(selectedIds);
  const selectionAtDragStartRef = useRef<ReadonlySet<number>>(selectedIds);
  const rafRef = useRef<number | null>(null);
  const [overlayStyle, setOverlayStyle] = useState<DragMarqueeSelectionResult['overlayStyle']>(null);
  const [suppressClick, setSuppressClick] = useState(false);
  const suppressTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);
  const docCleanupRef = useRef<(() => void) | null>(null);

  selectedIdsRef.current = selectedIds;

  useEffect(() => {
    if (!enabled) return;
    const el = containerRef.current;
    if (!el) return;

    const readPoint = (e: PointerEvent): Point => ({ x: e.clientX, y: e.clientY });

    const scheduleCompute = () => {
      if (rafRef.current != null) return;
      rafRef.current = globalThis.requestAnimationFrame(() => {
        rafRef.current = null;
        const container = containerRef.current;
        const start = startRef.current;
        const last = lastRef.current;
        if (!container || !start || !last) return;

        const containerRect = container.getBoundingClientRect();
        const raw = rectFromPoints(start, last);
        const clipped = clampToContainer(raw, containerRect);
        setOverlayStyle(rectToStyle(clipped, containerRect));

        const nodes = Array.from(container.querySelectorAll<HTMLElement>(itemSelector));
        const hits: number[] = [];
        for (const n of nodes) {
          const idRaw = n.dataset.assetId;
          const id = idRaw ? Number.parseInt(idRaw, 10) : Number.NaN;
          if (!Number.isFinite(id) || id <= 0) continue;
          const r = n.getBoundingClientRect();
          if (intersects(clipped, { left: r.left, top: r.top, right: r.right, bottom: r.bottom })) {
            hits.push(id);
          }
        }

        const base = unionModeRef.current
          ? new Set<number>(selectionAtDragStartRef.current)
          : new Set<number>();
        const next = new Set<number>(base);
        for (const id of hits) next.add(id);
        setSelectedIds(next);
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('button, a, input, textarea, select, [role="button"]')) {
        return;
      }

      docCleanupRef.current?.();
      docCleanupRef.current = null;

      selectionAtDragStartRef.current = new Set(selectedIdsRef.current);
      startRef.current = readPoint(e);
      lastRef.current = readPoint(e);
      unionModeRef.current = e.metaKey || e.ctrlKey;
      marqueeingRef.current = false;
      setMarqueeing(false);
      setOverlayStyle(null);

      const pointerId = e.pointerId;
      let captured = false;
      let gestureDone = false;

      const onDocMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const start = startRef.current;
        if (!start) return;
        const p = readPoint(ev);
        lastRef.current = p;
        const dist = Math.hypot(p.x - start.x, p.y - start.y);
        if (dist >= thresholdPx) {
          if (!marqueeingRef.current) {
            marqueeingRef.current = true;
            setMarqueeing(true);
          }
          if (!captured) {
            captured = true;
            try {
              el.setPointerCapture(pointerId);
            } catch {
              // ignore
            }
          }
          scheduleCompute();
        }
      };

      const finish = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (gestureDone) return;
        gestureDone = true;

        document.removeEventListener('pointermove', onDocMove);
        document.removeEventListener('pointerup', finish);
        document.removeEventListener('pointercancel', finish);
        docCleanupRef.current = null;

        if (captured) {
          try {
            el.releasePointerCapture(pointerId);
          } catch {
            // ignore
          }
        }

        const didMarquee = marqueeingRef.current;
        marqueeingRef.current = false;
        setMarqueeing(false);
        startRef.current = null;
        lastRef.current = null;
        unionModeRef.current = false;
        setOverlayStyle(null);
        if (rafRef.current != null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }

        if (didMarquee) {
          setSuppressClick(true);
          if (suppressTimerRef.current != null) {
            clearTimeout(suppressTimerRef.current);
          }
          suppressTimerRef.current = globalThis.setTimeout(() => {
            setSuppressClick(false);
            suppressTimerRef.current = null;
          }, 150);
        }
      };

      document.addEventListener('pointermove', onDocMove);
      document.addEventListener('pointerup', finish);
      document.addEventListener('pointercancel', finish);

      docCleanupRef.current = () => {
        document.removeEventListener('pointermove', onDocMove);
        document.removeEventListener('pointerup', finish);
        document.removeEventListener('pointercancel', finish);
      };
    };

    el.addEventListener('pointerdown', onPointerDown);

    return () => {
      docCleanupRef.current?.();
      docCleanupRef.current = null;
      el.removeEventListener('pointerdown', onPointerDown);
      if (suppressTimerRef.current != null) {
        clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = null;
      }
    };
  }, [enabled, itemSelector, setSelectedIds, thresholdPx]);

  return { containerRef, isMarqueeing: marqueeing, overlayStyle, suppressClick };
}
