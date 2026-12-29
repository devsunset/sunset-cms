'use client';



import { CITATION_ENGINES } from '../lib/geo-logic';


export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message.length > 0 ? e.message : fallback;
}

export const ENGINE_OPTIONS = CITATION_ENGINES.map((e) => ({
  value: e.value,
  label: e.label,
}));

export const ENGINE_FILTER_OPTIONS = [
  { value: '', label: '전체 엔진' },
  ...ENGINE_OPTIONS,
];

export const DAYS_OPTIONS = [
  { value: '7', label: '최근 7일' },
  { value: '30', label: '최근 30일' },
  { value: '90', label: '최근 90일' },
];

export type QueryForm = {
  engine: string;
  queryText: string;
  contentId: string;
  active: boolean;
};

export const EMPTY_QUERY_FORM: QueryForm = {
  engine: 'CHATGPT',
  queryText: '',
  contentId: '',
  active: true,
};

export type RecordForm = {
  engine: string;
  queryText: string;
  contentId: string;
  cited: boolean;
  citedUrl: string;
};

export const EMPTY_RECORD_FORM: RecordForm = {
  engine: 'CHATGPT',
  queryText: '',
  contentId: '',
  cited: true,
  citedUrl: '',
};

export function parseOptionalId(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;
  const id = Number.parseInt(trimmed, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}
