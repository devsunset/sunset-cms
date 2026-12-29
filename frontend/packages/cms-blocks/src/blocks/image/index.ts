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
  label: '이미지',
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
  validateData: (data) => {
    if (data.webAssetId == null && data.mobileAssetId == null) {
      return '웹/모바일 이미지 중 최소 1개는 선택해야 합니다.';
    }
    // 자산 메타(스토리지 UUID·발행 리소스)가 아직 확인되지 않으면 공개 화면에
    // 이미지가 나오지 않으므로, 확인이 끝날 때까지 저장을 막는다.
    if (
      data.webAssetId != null &&
      (data.webStorageUuid == null || (data.webPublishResource ?? '').trim().length === 0)
    ) {
      return '웹 이미지 정보를 확인 중입니다. 잠시 후 다시 시도하거나 이미지를 다시 선택하세요.';
    }
    if (
      data.mobileAssetId != null &&
      (data.mobileStorageUuid == null || (data.mobilePublishResource ?? '').trim().length === 0)
    ) {
      return '모바일 이미지 정보를 확인 중입니다. 잠시 후 다시 시도하거나 이미지를 다시 선택하세요.';
    }
    return null;
  },
  loadView: async () => {
    const mod = await import('./View');
    return mod.ImageBlockView;
  },
  loadEditor: async () => {
    const mod = await import('./Editor');
    return mod.ImageBlockEditor;
  },
};
