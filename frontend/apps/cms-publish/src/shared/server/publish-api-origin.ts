import 'server-only';

/**
 * cms-publish 서버 라우트에서 upstream(cms-api-publish)으로 프록시할 때 사용하는 origin.
 *
 * - 설정 키: `PUBLISH_API_URL`
 * - 예: `http://localhost:8082`
 * - 항상 trailing slash는 제거한다.
 */
export function getPublishApiOrigin(): string {
  const url = process.env.PUBLISH_API_URL;
  if (url == null || url.trim().length === 0) {
    throw new Error('설정 오류: PUBLISH_API_URL 없음');
  }
  return url.replace(/\/$/, '');
}

