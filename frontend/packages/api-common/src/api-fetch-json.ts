import type { ApiResponse } from './api-response';

/**
 * Author/BFF가 `application/json` + {@link ApiResponse} 계약으로 응답할 때의 기본 호출.
 * - HTTP 오류 시 throw, 본문의 `message` 우선.
 * - JSON이 아니거나 빈 실패 응답은 throw.
 * 다음은 **raw `fetch` 유지**: HTTP 상태 코드로 분기해야 할 때, blob/파일, presigned PUT, `keepalive` 로그아웃 등.
 */
export async function apiFetchJson<T>(
  url: string,
  options?: RequestInit,
): Promise<ApiResponse<T>> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const body = options?.body;
  const headers = new Headers(options?.headers);

  // fetch()에 문자열만 넘기면 브라우저가 Content-Type을 text/plain으로 둔다.
  // Spring @RequestBody(JSON)은 application/json이 필요하므로 보정한다.
  const isJsonStringBody =
    typeof body === 'string' &&
    body.length > 0 &&
    method !== 'GET' &&
    method !== 'HEAD' &&
    method !== 'OPTIONS';
  if (isJsonStringBody) {
    const ct = headers.get('Content-Type') ?? '';
    if (ct === '' || ct.toLowerCase().includes('text/plain')) {
      headers.set('Content-Type', 'application/json');
    }
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') ?? '';
  const rawText = await res.text();
  const rawPreview = rawText.slice(0, 240);

  if (rawText.trim().length === 0) {
    if (res.ok || res.status === 204 || res.status === 205) {
      return {
        success: true,
        code: 'NO_CONTENT',
        message: '',
        data: null,
        timestamp: new Date().toISOString(),
      };
    }
    console.error('[apiFetchJson] Empty response body', {
      method,
      url,
      status: res.status,
      statusText: res.statusText,
      contentType,
    });
    throw new Error(`응답 본문이 비어있습니다 (${method} ${url}, ${res.status})`);
  }

  if (!contentType.includes('application/json')) {
    console.error('[apiFetchJson] Non-JSON response received', {
      method,
      url,
      status: res.status,
      statusText: res.statusText,
      contentType,
      rawPreview,
    });
    throw new Error(`JSON이 아닌 응답입니다 (${method} ${url}, ${res.status})`);
  }

  let json: ApiResponse<T>;
  try {
    json = JSON.parse(rawText) as ApiResponse<T>;
  } catch (error) {
    console.error('[apiFetchJson] Failed to parse JSON response', {
      method,
      url,
      status: res.status,
      statusText: res.statusText,
      contentType,
      rawPreview,
      error,
    });
    throw new Error(`JSON 파싱 실패 (${method} ${url}, ${res.status})`);
  }

  if (!res.ok) {
    throw new Error(json.message ?? `요청 실패 (${method} ${url}, ${res.status})`);
  }
  return json;
}
