/**
 * 기동 시 환경 검증 + Windows CMD 창 제목 유지(개발 모드).
 *
 * 운영(NODE_ENV=production)에서는 AUTH_SECRET이 없거나 너무 짧으면 기동을 실패시킨다.
 * 플레이스홀더/기본값 수준의 짧은 비밀값으로 세션 서명이 이뤄지는 것을 막기 위함이다.
 * 값 자체는 로그에 남기지 않는다.
 */
const DEV_CONSOLE_TITLE = 'sunset-cms-frontend-author-3001';
const MIN_AUTH_SECRET_LENGTH = 32;

function assertProductionAuthSecret(): void {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(
      'AUTH_SECRET must be set to a random value of at least ' +
        MIN_AUTH_SECRET_LENGTH +
        ' characters in production.',
    );
  }
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'edge') {
    return;
  }
  assertProductionAuthSecret();
  if (process.env.NODE_ENV !== 'development') {
    return;
  }
  const apply = (): void => {
    process.title = DEV_CONSOLE_TITLE;
  };
  apply();
  const devConsoleTitleInterval = setInterval(apply, 4000);
  process.once('exit', () => {
    clearInterval(devConsoleTitleInterval);
  });
}
