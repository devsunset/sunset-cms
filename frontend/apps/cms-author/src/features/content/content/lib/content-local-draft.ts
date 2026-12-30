/**
 * 콘텐츠 편집 화면 로컬 초안(localStorage). 키: `cms-author:content-local-draft:{contentId}` (예: …:5).
 *
 * - 화면은 항상 서버 조회 기준으로 갱신. 이 키에 쓰는 값은 **편집(미저장 flush)·저장 후 재기록·응급복구** 등, 진입 시 서버로 자동 시드하지 않음.
 * - flush·비교는 `readContentLocalDraft` + 정규화.
 * - **일주일 초과** 편집본은 로그인 성공 시 `purgeStaleContentLocalDraftsAfterLogin` 으로 일괄 제거한다.
 */

import type { ContentResponse } from '@/features/content/types/types/content';

const STORAGE_KEY_PREFIX = 'cms-author:content-local-draft:';

/**
 * `savedAt` 기준 보관·만료·로그인 후 일괄 정리에 공통 사용 (일주일).
 * 편집 화면에 들어오지 않아도 로그인 성공 시 오래된 키가 제거된다.
 */
export const CONTENT_LOCAL_DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type ContentLocalDraftPayload = Readonly<{
  contentId: number;
  /**
   * 로컬 스토리지에 이 편집본을 마지막으로 쓴 시각(ISO).
   * 시드·flush·저장 후 재시드할 때마다 갱신되므로 “편집본 마지막 갱신 시각”으로 쓰면 된다.
   */
  savedAt: string;
  /** 페이로드에 넣을 당시 기준 서버 `updatedAt` (서버에서 내용 바뀌었는지 판별) */
  serverUpdatedAt: string | null;
  metadata: Record<string, unknown>;
  title: string;
  slug: string | null;
  siteNodeId: number | null | undefined;
}>;

export type SaveContentLocalDraftResult =
  | { ok: true }
  | { ok: false; reason: 'quota' | 'serialize' | 'invalid' };

function storageKey(contentId: number): string {
  return `${STORAGE_KEY_PREFIX}${contentId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

export function isContentLocalDraftExpired(savedAt: string): boolean {
  const t = Date.parse(savedAt);
  if (Number.isNaN(t)) {
    return true;
  }
  return Date.now() - t > CONTENT_LOCAL_DRAFT_MAX_AGE_MS;
}

/**
 * 객체 키 순서 등으로 JSON.stringify만 비교하면 서버 metadata vs 폼 재구성 metadata가 달라져
 * 재진입 시 flush가 LS를 덮어쓰는 문제가 생긴다. 비교 전에 키 정렬·중첩 정규화를 한다.
 */
function normalizeForJsonCompare(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(normalizeForJsonCompare);
  }
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
    // 키는 Object.keys 결과만 사용(신뢰 가능한 문자열).
    // eslint-disable-next-line security/detect-object-injection -- JSON 정규화용 재귀
    out[key] = normalizeForJsonCompare(obj[key]);
  }
  return out;
}

function metadataJsonEquals(a: Record<string, unknown>, b: Record<string, unknown> | null | undefined): boolean {
  if (b == null || !isRecord(b)) {
    return false;
  }
  try {
    return (
      JSON.stringify(normalizeForJsonCompare(a)) === JSON.stringify(normalizeForJsonCompare(b))
    );
  } catch {
    return false;
  }
}

/**
 * 로컬 초안이 현재 서버에서 불러온 콘텐츠와 동일하면 true (복구 UI 불필요·삭제 후보).
 */
export function isLocalDraftSyncedWithServer(
  draft: ContentLocalDraftPayload,
  content: ContentResponse,
): boolean {
  if (draft.title !== content.title) {
    return false;
  }
  if ((draft.slug ?? '') !== (content.slug ?? '')) {
    return false;
  }
  if ((draft.siteNodeId ?? null) !== (content.siteNodeId ?? null)) {
    return false;
  }
  const meta = content.metadata;
  if (meta == null || !isRecord(meta)) {
    return false;
  }
  return metadataJsonEquals(draft.metadata, meta);
}

/**
 * 복구 아이콘 표시: 만료되지 않았고, 서버 스냅샷과 로컬 초안이 다를 때.
 */
export function shouldOfferLocalDraftRestore(
  draft: ContentLocalDraftPayload | null,
  content: ContentResponse,
): boolean {
  if (draft == null) {
    return false;
  }
  if (isContentLocalDraftExpired(draft.savedAt)) {
    return false;
  }
  return !isLocalDraftSyncedWithServer(draft, content);
}

function getBrowserLocalStorage(): Storage | null {
  return globalThis.localStorage ?? null;
}

function parseOptionalStringField(raw: unknown): string | null {
  if (raw == null) {
    return null;
  }
  return typeof raw === 'string' ? raw : null;
}

function parseSiteNodeIdField(raw: unknown): number | null | undefined {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  return undefined;
}

function parseContentIdField(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseDraftRecord(parsed: Record<string, unknown>): ContentLocalDraftPayload | null {
  const idRaw = parsed.contentId;
  const savedAt = parsed.savedAt;
  const metadata = parsed.metadata;
  const titleRaw = parsed.title;
  const contentId = parseContentIdField(idRaw);
  const title = typeof titleRaw === 'string' ? titleRaw : '';
  if (contentId == null || typeof savedAt !== 'string' || !isRecord(metadata)) {
    return null;
  }
  return {
    contentId,
    savedAt,
    serverUpdatedAt: parseOptionalStringField(parsed.serverUpdatedAt),
    metadata,
    title,
    slug: parseOptionalStringField(parsed.slug),
    siteNodeId: parseSiteNodeIdField(parsed.siteNodeId),
  };
}

/**
 * `cms-author:content-local-draft:{contentId}` 키가 localStorage 에 존재하는지(값 문자열 유무).
 * **서버 조회본으로 LS 를 처음 넣을지**는 이것만으로 판단하면 된다. 키가 있으면 시드하지 않는다.
 */
export function hasContentLocalDraftStorageKey(contentId: number): boolean {
  const ls = getBrowserLocalStorage();
  if (ls == null || !Number.isFinite(contentId) || contentId <= 0) {
    return false;
  }
  try {
    const raw = ls.getItem(storageKey(contentId));
    return raw != null && raw.length > 0;
  } catch {
    return false;
  }
}

export function readContentLocalDraft(contentId: number): ContentLocalDraftPayload | null {
  const ls = getBrowserLocalStorage();
  if (ls == null) {
    return null;
  }
  if (!Number.isFinite(contentId) || contentId <= 0) {
    return null;
  }
  try {
    const raw = ls.getItem(storageKey(contentId));
    if (raw == null || raw.length === 0) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) {
      return null;
    }
    return parseDraftRecord(parsed);
  } catch {
    return null;
  }
}

export function saveContentLocalDraft(payload: ContentLocalDraftPayload): SaveContentLocalDraftResult {
  const ls = getBrowserLocalStorage();
  if (ls == null) {
    return { ok: false, reason: 'invalid' };
  }
  if (!Number.isFinite(payload.contentId) || payload.contentId <= 0) {
    return { ok: false, reason: 'invalid' };
  }
  try {
    ls.setItem(storageKey(payload.contentId), JSON.stringify(payload));
    return { ok: true };
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') {
      return { ok: false, reason: 'quota' };
    }
    return { ok: false, reason: 'serialize' };
  }
}

export function clearContentLocalDraft(contentId: number): void {
  const ls = getBrowserLocalStorage();
  if (ls == null) {
    return;
  }
  if (!Number.isFinite(contentId) || contentId <= 0) {
    return;
  }
  try {
    ls.removeItem(storageKey(contentId));
  } catch {
    // ignore
  }
}

function safeStorageRemoveItem(ls: Storage, key: string): void {
  try {
    ls.removeItem(key);
  } catch {
    // Safari private / 할당 실패 등 — 호출부에서 로그인 등 주 경로를 막지 않음
  }
}

/** @returns 키를 제거했으면 true — 내부 예외는 삼키고 false */
function removeOneContentLocalDraftIfStale(ls: Storage, key: string, now: number, maxAgeMs: number): boolean {
  try {
    let raw: string | null;
    try {
      raw = ls.getItem(key);
    } catch {
      return false;
    }
    if (raw == null || raw.length === 0) {
      safeStorageRemoveItem(ls, key);
      return true;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isRecord(parsed)) {
        safeStorageRemoveItem(ls, key);
        return true;
      }
      const savedAt = parsed.savedAt;
      if (typeof savedAt !== 'string') {
        safeStorageRemoveItem(ls, key);
        return true;
      }
      const t = Date.parse(savedAt);
      if (Number.isNaN(t)) {
        safeStorageRemoveItem(ls, key);
        return true;
      }
      if (now - t > maxAgeMs) {
        safeStorageRemoveItem(ls, key);
        return true;
      }
      return false;
    } catch {
      safeStorageRemoveItem(ls, key);
      return true;
    }
  } catch {
    return false;
  }
}

/**
 * `savedAt` 이 maxAgeMs 보다 오래된 `cms-author:content-local-draft:*` 항목을 모두 제거한다.
 * 예외는 삼키고 0을 반환한다(호출부 안전).
 * @returns 제거한 키 개수
 */
export function purgeContentLocalDraftsOlderThan(maxAgeMs: number): number {
  try {
    const ls = getBrowserLocalStorage();
    if (ls == null || maxAgeMs < 0) {
      return 0;
    }
    const now = Date.now();
    let removed = 0;
    const keysToCheck: string[] = [];
    try {
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k?.startsWith(STORAGE_KEY_PREFIX) === true) {
          keysToCheck.push(k);
        }
      }
    } catch {
      return 0;
    }
    for (const key of keysToCheck) {
      try {
        if (removeOneContentLocalDraftIfStale(ls, key, now, maxAgeMs)) {
          removed++;
        }
      } catch {
        // 한 키 실패가 전체 purge를 깨지 않게
      }
    }
    return removed;
  } catch {
    return 0;
  }
}

/**
 * 로그인 성공 직후 호출 — 일주일 초과 편집본만 정리.
 * **절대 throw 하지 않는다.** 로그인·라우팅이 항상 우선이다.
 */
export function purgeStaleContentLocalDraftsAfterLogin(): void {
  try {
    purgeContentLocalDraftsOlderThan(CONTENT_LOCAL_DRAFT_MAX_AGE_MS);
  } catch {
    // ignore — 로그인 성공 경로 보호
  }
}
