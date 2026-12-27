import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiFetchJson } from './api-fetch-json';

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('apiFetchJson', () => {
  it('ApiResponse 계약의 성공 응답을 그대로 반환한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ success: true, code: 'OK', message: '', data: { id: 1 }, timestamp: '2026-01-01T00:00:00Z' }),
      ),
    );
    const res = await apiFetchJson<{ id: number }>('/api/admin/contents/1');
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ id: 1 });
  });

  it('빈 본문 204 응답은 NO_CONTENT 성공으로 변환한다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
    const res = await apiFetchJson('/api/admin/contents/1', { method: 'DELETE' });
    expect(res).toMatchObject({ success: true, code: 'NO_CONTENT', data: null });
  });

  it('HTTP 오류 시 본문의 message로 throw한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          { success: false, code: 'NOT_FOUND', message: '콘텐츠가 없습니다', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    );
    await expect(apiFetchJson('/api/admin/contents/999')).rejects.toThrow('콘텐츠가 없습니다');
  });

  it('JSON이 아닌 응답은 throw한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>오류</html>', { status: 502, headers: { 'content-type': 'text/html' } })),
    );
    await expect(apiFetchJson('/api/admin/contents')).rejects.toThrow('JSON이 아닌 응답');
  });

  it('JSON 문자열 본문에는 Content-Type을 application/json으로 보정한다', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      jsonResponse({ success: true, code: 'OK', message: '', data: null, timestamp: '' }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await apiFetchJson('/api/admin/contents', { method: 'POST', body: JSON.stringify({ title: '제목' }) });
    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get('content-type')).toContain('application/json');
  });

  it('GET 요청에는 Content-Type을 강제하지 않는다', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      jsonResponse({ success: true, code: 'OK', message: '', data: null, timestamp: '' }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await apiFetchJson('/api/admin/contents');
    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get('content-type')).toBeNull();
  });
});
