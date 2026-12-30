import { create } from 'zustand';

import type { AnyStudioBlock as StudioBlock } from '@sunset/cms-blocks';

const MAX_HISTORY = 50;

function cloneBlocks(blocks: StudioBlock[]): StudioBlock[] {
  return structuredClone(blocks);
}

function blocksEqual(a: StudioBlock[], b: StudioBlock[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

type StudioBlocksHistoryState = Readonly<{
  past: StudioBlock[][];
  future: StudioBlock[][];
  commit: (prev: StudioBlock[], next: StudioBlock[]) => void;
  reset: () => void;
  undo: (current: StudioBlock[]) => StudioBlock[] | null;
  redo: (current: StudioBlock[]) => StudioBlock[] | null;
}>;

export const useStudioBlocksHistoryStore = create<StudioBlocksHistoryState>((set, get) => ({
  past: [],
  future: [],

  commit: (prev, next) => {
    if (blocksEqual(prev, next)) {
      return;
    }
    const prevSnap = cloneBlocks(prev);
    queueMicrotask(() => {
      set((state) => {
        const last = state.past.at(-1);
        if (last != null && blocksEqual(last, prevSnap)) {
          return state;
        }
        return {
          past: [...state.past, prevSnap].slice(-MAX_HISTORY),
          future: [],
        };
      });
    });
  },

  reset: () => {
    set({ past: [], future: [] });
  },

  undo: (current) => {
    const { past, future } = get();
    if (past.length === 0) {
      return null;
    }
    const previous = past.at(-1);
    const newPast = past.slice(0, -1);
    set({
      past: newPast,
      future: [cloneBlocks(current), ...future],
    });
    if (previous == null) {
      return null;
    }
    return cloneBlocks(previous);
  },

  redo: (current) => {
    const { past, future } = get();
    if (future.length === 0) {
      return null;
    }
    const nextState = future[0];
    const newFuture = future.slice(1);
    set({
      past: [...past, cloneBlocks(current)],
      future: newFuture,
    });
    return cloneBlocks(nextState);
  },
}));

export function useStudioBlocksHistoryCanUndo(): boolean {
  return useStudioBlocksHistoryStore((s) => s.past.length > 0);
}

export function useStudioBlocksHistoryCanRedo(): boolean {
  return useStudioBlocksHistoryStore((s) => s.future.length > 0);
}
