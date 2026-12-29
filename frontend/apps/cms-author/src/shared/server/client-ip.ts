/**
 * BFF가 백엔드에 전달할 클라이언트 IP 헤더.
 *
 * 백엔드 rate limit이 프론트 IP 하나로 전체 사용자를 합산 제한하지 않도록
 * 원래 클라이언트 IP를 X-Forwarded-For로 넘긴다. 백엔드는 내부 프록시에서 온
 * 요청일 때만 이 헤더를 신뢰한다.
 */
export function forwardedForHeader(req: Request): Record<string, string> {
  const forwarded = req.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  const candidate = first || req.headers.get('x-real-ip')?.trim() || '';
  if (/^[0-9a-fA-F:.]{3,64}$/.test(candidate)) {
    return { 'x-forwarded-for': candidate };
  }
  return {};
}

/** next/headers의 Headers에서 같은 헤더를 만든다(서버 액션·NextAuth 경로용). */
export function forwardedForHeaderFromHeaders(h: Headers): Record<string, string> {
  const forwarded = h.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  const candidate = first || h.get('x-real-ip')?.trim() || '';
  if (/^[0-9a-fA-F:.]{3,64}$/.test(candidate)) {
    return { 'x-forwarded-for': candidate };
  }
  return {};
}
