import type { BlockDefinition, LayoutRowData } from '../../types';
import { parseLayoutRowDataForDefinition } from './parse-layout-data';

const DEFAULT_LAYOUT_ROW: LayoutRowData = {
  ratio: '1:1',
  gap: 'md',
  columns: { left: [], right: [] },
};

export const layoutRowBlockDefinition: BlockDefinition<'LAYOUT_ROW', LayoutRowData> = {
  type: 'LAYOUT_ROW',
  label: '행 레이아웃',
  description: '2열 그리드로 블록을 나란히 배치',
  icon: 'layout',
  editorModalSize: 'lg',
  defaultData: () => ({
    ...DEFAULT_LAYOUT_ROW,
    columns: { left: [], right: [] },
  }),
  parseData: parseLayoutRowDataForDefinition,
  summarize: (block) => {
    const n = block.data.columns.left.length + block.data.columns.right.length;
    return `비율 ${block.data.ratio} · 자식 ${n}개`;
  },
  loadView: async () => {
    const mod = await import('./View');
    return mod.LayoutRowBlockView;
  },
  loadEditor: async () => {
    const mod = await import('./Editor');
    return mod.LayoutRowBlockEditor;
  },
};
