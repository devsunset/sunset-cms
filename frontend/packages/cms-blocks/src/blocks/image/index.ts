import type { BlockDefinition, ImageBlockData } from '../../types';

const DEFAULT_IMAGE: ImageBlockData = {
  webAssetId: null,
  mobileAssetId: null,
  webAlt: '',
  mobileAlt: '',
  webCaption: '',
  mobileCaption: '',
  webStorageUuid: null,
  mobileStorageUuid: null,
  webPublishResource: null,
  mobilePublishResource: null,
};

function parseOptionalId(v: unknown): number | null {
  if (v === undefined || v === null) {
    return null;
  }
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
    return Math.trunc(v);
  }
  if (typeof v === 'string') {
    const t = v.trim();
    if (t.length === 0) {
      return null;
    }
    const n = Number(t);
    if (Number.isFinite(n) && n > 0) {
      return Math.trunc(n);
    }
  }
  return null;
}

function altFieldFromRaw(
  rawField: unknown,
  legacyAlt: string,
  defaultAlt: string,
): string {
  if (typeof rawField === 'string') {
    return rawField;
  }
  if (legacyAlt.length > 0) {
    return legacyAlt;
  }
  return defaultAlt;
}

function captionFieldFromRaw(
  specific: unknown,
  legacy: string,
  fallback: string,
): string {
  if (typeof specific === 'string') {
    return specific;
  }
  if (legacy.length > 0) {
    return legacy;
  }
  return fallback;
}

function parseOptionalUuid(v: unknown): string | null {
  if (v === undefined || v === null) {
    return null;
  }
  if (typeof v === 'string') {
    const t = v.trim().toLowerCase();
    if (/^[a-f0-9]{32}$/.test(t)) {
      return t;
    }
  }
  return null;
}

function parseImageData(input: unknown): ImageBlockData {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) {
    return { ...DEFAULT_IMAGE };
  }
  const raw = input as Record<string, unknown>;
  const webAssetId = parseOptionalId(raw.webAssetId);
  const mobileAssetId = parseOptionalId(raw.mobileAssetId);
  const legacyAlt = typeof raw.alt === 'string' ? raw.alt : '';
  const webAlt = altFieldFromRaw(raw.webAlt, legacyAlt, DEFAULT_IMAGE.webAlt);
  const mobileAlt = altFieldFromRaw(
    raw.mobileAlt,
    legacyAlt,
    DEFAULT_IMAGE.mobileAlt,
  );
  const legacyCaption = typeof raw.caption === 'string' ? raw.caption : '';
  const webCaption = captionFieldFromRaw(
    raw.webCaption,
    legacyCaption,
    DEFAULT_IMAGE.webCaption,
  );
  const mobileCaption = captionFieldFromRaw(
    raw.mobileCaption,
    legacyCaption,
    DEFAULT_IMAGE.mobileCaption,
  );
  const webStorageUuid = parseOptionalUuid(raw.webStorageUuid);
  const mobileStorageUuid = parseOptionalUuid(raw.mobileStorageUuid);
  const webPublishResource =
    typeof raw.webPublishResource === 'string' &&
    raw.webPublishResource.trim().length > 0
      ? raw.webPublishResource.trim()
      : null;
  const mobilePublishResource =
    typeof raw.mobilePublishResource === 'string' &&
    raw.mobilePublishResource.trim().length > 0
      ? raw.mobilePublishResource.trim()
      : null;
  return {
    webAssetId,
    mobileAssetId,
    webAlt,
    mobileAlt,
    webCaption,
    mobileCaption,
    webStorageUuid,
    mobileStorageUuid,
    webPublishResource,
    mobilePublishResource,
  };
}

export const imageBlockDefinition: BlockDefinition<'IMAGE', ImageBlockData> = {
  type: 'IMAGE',
  label: 'Image',
  description: '웹·모바일 자산 이미지',
  icon: 'image',
  defaultData: () => ({ ...DEFAULT_IMAGE }),
  parseData: parseImageData,
  summarize: (block) => {
    const parts: string[] = [];
    if (block.data.webAssetId != null) {
      parts.push(`웹 #${block.data.webAssetId}`);
    }
    if (block.data.mobileAssetId != null) {
      parts.push(`모바일 #${block.data.mobileAssetId}`);
    }
    if (parts.length === 0) {
      return '(이미지 미지정)';
    }
    return parts.join(' · ');
  },
  editorModalSize: 'lg',
  validateData: (data) =>
    data.webAssetId == null && data.mobileAssetId == null
      ? '웹/모바일 이미지 중 최소 1개는 선택해야 합니다.'
      : null,
  loadView: async () => {
    const mod = await import('./View');
    return mod.ImageBlockView;
  },
  loadEditor: async () => {
    const mod = await import('./Editor');
    return mod.ImageBlockEditor;
  },
};
