import type { AnyStudioBlock, BlockManifest } from '../../manifest';
import { layoutRowBlockDefinition } from './index';

export const manifest: BlockManifest = {
  type: layoutRowBlockDefinition.type,
  label: layoutRowBlockDefinition.label,
  description: layoutRowBlockDefinition.description,
  createContentPlaceholder: ({ id, ctx }) => ({
    id,
    type: 'LAYOUT_ROW',
    data: {
      ratio: '1:1',
      gap: 'md',
      children: [
        { id: ctx.newBlockId(), type: 'RICH_TEXT', data: { html: '<p>좌측</p>' } },
        { id: ctx.newBlockId(), type: 'RICH_TEXT', data: { html: '<p>우측</p>' } },
      ],
    },
  }),
  diffSignature: (block) => block,
  parseContentBlock: ({ id, data, ctx }) => {
    const ratioRaw = data.ratio;
    const ratio = ratioRaw === '1:1' || ratioRaw === '1:2' || ratioRaw === '2:1' ? ratioRaw : '1:1';
    const gapRaw = data.gap;
    const gap = gapRaw === 'none' || gapRaw === 'sm' || gapRaw === 'md' || gapRaw === 'lg' ? gapRaw : 'md';
    const children: any[] = [];
    // 스튜디오 저장 형식(columns)과 공개 변환 형식(children)을 모두 받는다.
    // columns만 있으면 좌/우를 번갈아 배치한다(저장 후 공개 화면에서 자식이 사라지는 문제 방지).
    let rawChildren: unknown[] = Array.isArray(data.children) ? data.children : [];
    if (rawChildren.length === 0 && data.columns != null && typeof data.columns === 'object') {
      const columns = data.columns as Record<string, unknown>;
      const left = Array.isArray(columns.left) ? columns.left : [];
      const right = Array.isArray(columns.right) ? columns.right : [];
      const interleaved: unknown[] = [];
      const max = Math.max(left.length, right.length);
      for (let i = 0; i < max; i += 1) {
        if (left.at(i) !== undefined) interleaved.push(left.at(i));
        if (right.at(i) !== undefined) interleaved.push(right.at(i));
      }
      rawChildren = interleaved;
    }
    for (const item of rawChildren) {
      const child = ctx.parseChild(item);
      if (child != null) {
        children.push(child);
      }
    }
    return { id, type: 'LAYOUT_ROW', data: { ratio, gap, children } };
  },
  views: {
    loadServer: async () => {
      const mod = await import('./ServerView');
      return mod.LayoutRowServerView;
    },
    loadClient: async () => {
      const mod = await import('./ServerView');
      return mod.LayoutRowServerView;
    },
  },
  studio: {
    defaultData: layoutRowBlockDefinition.defaultData,
    parseData: layoutRowBlockDefinition.parseData,
    // BlockManifest는 studio를 StudioDefinition<any>로 두어 블록별 summarize 시그니처를 허용한다.
    summarize: layoutRowBlockDefinition.summarize as any,
    editorModalSize: layoutRowBlockDefinition.editorModalSize,
    loadView: layoutRowBlockDefinition.loadView,
    loadEditor: layoutRowBlockDefinition.loadEditor,
    duplicate: ({ block, createId, duplicateChild }) => ({
      id: createId(),
      type: 'LAYOUT_ROW',
      data: {
        ratio: block.data.ratio,
        gap: block.data.gap,
        columns: {
          left: block.data.columns.left.map((c: AnyStudioBlock) => duplicateChild(c)),
          right: block.data.columns.right.map((c: AnyStudioBlock) => duplicateChild(c)),
        },
      },
    }),
    toContentBlockForPreview: ({ block, toChild }) => {
      const left = block.data.columns.left.map((c: AnyStudioBlock) => toChild(c));
      const right = block.data.columns.right.map((c: AnyStudioBlock) => toChild(c));
      const interleave = <T,>(l: readonly T[], r: readonly T[]) => {
        const out: T[] = [];
        const lq = [...l];
        const rq = [...r];
        while (lq.length > 0 || rq.length > 0) {
          const li = lq.shift();
          if (li != null) out.push(li);
          const ri = rq.shift();
          if (ri != null) out.push(ri);
        }
        return out;
      };
      return {
        id: block.id,
        type: 'LAYOUT_ROW',
        data: {
          ratio: block.data.ratio,
          gap: block.data.gap,
          children: interleave(left, right),
        },
      };
    },
    placeholderData: layoutRowBlockDefinition.defaultData,
  },
};

