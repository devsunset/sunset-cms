/** API 호출 실패의 단일 오류 타입. 화면은 code/status로 분기하고 message를 표시한다. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly url: string;
  readonly method: string;

  constructor(args: Readonly<{ message: string; code?: string; status?: number; url?: string; method?: string }>) {
    super(args.message);
    this.name = 'ApiError';
    this.code = args.code ?? 'API_ERROR';
    this.status = args.status ?? 0;
    this.url = args.url ?? '';
    this.method = args.method ?? 'GET';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** catch 블록의 표시 문구 통일: ApiError·Error는 message, 그 외는 fallback. */
export function getErrorMessage(error: unknown, fallback = '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}
