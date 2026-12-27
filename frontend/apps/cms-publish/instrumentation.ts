/** Windows CMD: next dev 가 process.title 을 덮어쓸 때 창 제목 고정 (cms-author 와 동일 패턴). */
const DEV_CONSOLE_TITLE = 'sunset-cms-frontend-publish-3000';

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'edge') {
    return;
  }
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
