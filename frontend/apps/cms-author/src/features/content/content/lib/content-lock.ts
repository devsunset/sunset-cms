'use client';

/**
 * 콘텐츠 편집 잠금 클라이언트.
 *
 * 편집 화면 진입 시 잠금을 획득하고 하트비트로 유지한다. 토큰은 이 탭의
 * sessionStorage에만 보관해 저장 요청에 함께 보내며, 다른 탭·사용자와의
 * 저장 충돌은 서버가 최종 판정한다.
 */

export type ContentLockInfo = Readonly<{
  contentId: number;
  locked: boolean;
  ownedByMe: boolean;
  holderUserId: string | null;
  holderUsername: string | null;
  acquiredAt: string | null;
  heartbeatAt: string | null;
  expiresAt: string | null;
  lockToken: string | null;
}>;

type ApiResponse<T> = Readonly<{
  success: boolean;
  code?: string;
  message?: string;
  data: T | null;
}>;

const TOKEN_KEY_PREFIX = 'cms-author:content-lock:';

export function getContentLockToken(contentId: number): string | null {
  try {
    return window.sessionStorage.getItem(`${TOKEN_KEY_PREFIX}${contentId}`);
  } catch {
    return null;
  }
}

export function setContentLockToken(contentId: number, token: string | null): void {
  try {
    if (token == null || token.length === 0) {
      window.sessionStorage.removeItem(`${TOKEN_KEY_PREFIX}${contentId}`);
    } else {
      window.sessionStorage.setItem(`${TOKEN_KEY_PREFIX}${contentId}`, token);
    }
  } catch {
    // 저장 공간을 쓸 수 없어도 잠금 자체는 서버 상태로 동작한다.
  }
}

async function lockRequest(
  contentId: number,
  action: 'status' | 'acquire' | 'heartbeat' | 'release' | 'force-release',
  body?: Readonly<{ lockToken: string | null }>,
): Promise<ContentLockInfo> {
  const res = await fetch(`/api/admin/content/contents/${contentId}/lock/${action}`, {
    method: action === 'status' ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body == null ? undefined : { 'Content-Type': 'application/json' },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const parsed = (await res.json().catch(() => null)) as ApiResponse<ContentLockInfo> | null;
  if (!res.ok || parsed == null || !parsed.success || parsed.data == null) {
    throw new Error(parsed?.message ?? '편집 잠금 상태를 확인하지 못했습니다.');
  }
  return parsed.data;
}

export function fetchContentLockStatus(contentId: number): Promise<ContentLockInfo> {
  return lockRequest(contentId, 'status');
}

export function acquireContentLock(contentId: number): Promise<ContentLockInfo> {
  return lockRequest(contentId, 'acquire', { lockToken: null });
}

export function heartbeatContentLock(
  contentId: number,
  lockToken: string,
): Promise<ContentLockInfo> {
  return lockRequest(contentId, 'heartbeat', { lockToken });
}

export function releaseContentLock(
  contentId: number,
  lockToken: string,
): Promise<ContentLockInfo> {
  return lockRequest(contentId, 'release', { lockToken });
}

export function forceReleaseContentLock(contentId: number): Promise<ContentLockInfo> {
  return lockRequest(contentId, 'force-release', { lockToken: null });
}

/** 탭 종료 시에도 닿도록 sendBeacon으로 해제한다. 실패해도 만료로 풀린다. */
export function releaseContentLockBeacon(contentId: number, lockToken: string): void {
  try {
    const body = new Blob([JSON.stringify({ lockToken })], { type: 'text/plain' });
    navigator.sendBeacon(`/api/admin/content/contents/${contentId}/lock/release`, body);
  } catch {
    // 무시: 잠금은 만료 시각이 지나면 자동으로 풀린다.
  }
}

/** 보유자 표시명. 이름이 없으면 ID, 둘 다 없으면 '다른 사용자'. */
export function lockHolderLabel(lock: ContentLockInfo | null): string {
  const name = lock?.holderUsername?.trim();
  if (name != null && name.length > 0) return name;
  const id = lock?.holderUserId?.trim();
  if (id != null && id.length > 0) return id;
  return '다른 사용자';
}
