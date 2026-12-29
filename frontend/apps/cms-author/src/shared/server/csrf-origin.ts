/**
 * CSRF 방어: 상태 변경 BFF 요청의 Origin이 자기 호스트와 같은지 검사한다.
 * SameSite=Lax에만 의존하지 않기 위한 2차 방어다. Origin이 없는 서버 간
 * 호출은 통과시키되, 브라우저가 보낸 교차 출처 Origin은 거부한다.
 */
export function isCrossOriginRequest(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host;
    const host = req.headers.get('host') ?? new URL(req.url).host;
    return originHost !== host;
  } catch {
    return true;
  }
}
