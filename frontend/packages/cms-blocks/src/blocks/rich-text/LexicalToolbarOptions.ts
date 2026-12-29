'use client';

import { type ElementFormatType } from 'lexical';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react';


export type BlockType = 'paragraph' | 'h1' | 'h2' | 'h3' | 'bullet' | 'number' | 'check' | 'quote' | 'code';

export type ToolbarState = Readonly<{
  canUndo: boolean;
  canRedo: boolean;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  subscript: boolean;
  superscript: boolean;
  highlight: boolean;
  blockType: BlockType;
  align: ElementFormatType;
  fontFamily: string;
  fontSizePx: number;
  color: string;
  bgColor: string;
}>;

export const DEFAULT_STATE: ToolbarState = {
  canUndo: false,
  canRedo: false,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  subscript: false,
  superscript: false,
  highlight: false,
  blockType: 'paragraph',
  align: 'left',
  fontFamily: 'Arial',
  fontSizePx: 15,
  color: '#111827',
  bgColor: '#ffffff',
};

export const FONT_FAMILY_OPTIONS: readonly string[] = [
  'Arial',
  'Courier New',
  'Georgia',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'system-ui',
];

export const BLOCK_OPTIONS: ReadonlyArray<{ value: BlockType; label: string }> = [
  { value: 'paragraph', label: '본문' },
  { value: 'h1', label: '제목 1' },
  { value: 'h2', label: '제목 2' },
  { value: 'h3', label: '제목 3' },
  { value: 'bullet', label: '글머리 목록' },
  { value: 'number', label: '번호 목록' },
  { value: 'check', label: '체크 목록' },
  { value: 'quote', label: '인용구' },
  { value: 'code', label: '코드 블록' },
];

export const ALIGN_MENU: ReadonlyArray<{ value: ElementFormatType; label: string; shortcut?: string; Icon: typeof AlignLeft }> = [
  { value: 'left', label: '왼쪽 정렬', shortcut: 'Ctrl+Shift+L', Icon: AlignLeft },
  { value: 'center', label: '가운데 정렬', shortcut: 'Ctrl+Shift+E', Icon: AlignCenter },
  { value: 'right', label: '오른쪽 정렬', shortcut: 'Ctrl+Shift+R', Icon: AlignRight },
  { value: 'justify', label: '양쪽 정렬', shortcut: 'Ctrl+Shift+J', Icon: AlignJustify },
  { value: 'start', label: '시작 정렬', Icon: AlignLeft },
  { value: 'end', label: '끝 정렬', Icon: AlignRight },
];

export const PRESET_COLORS: readonly string[] = [
  '#f44336',
  '#ff9800',
  '#ffeb3b',
  '#795548',
  '#8bc34a',
  '#2e7d32',
  '#9c27b0',
  '#e91e63',
  '#2196f3',
  '#00bcd4',
  '#cddc39',
  '#000000',
  '#424242',
  '#9e9e9e',
  '#ffffff',
  '#eeeeee',
];
