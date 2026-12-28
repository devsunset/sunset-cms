import type { Server } from 'node:http';

import { MOCK_AUTHOR_URL, startMockAuthorApi } from './helpers/mock-author-api';

let server: Server | null = null;

/**
 * 화면 QA용 목 Author API 기동.
 * 실제 백엔드를 붙여 실행할 때(QA_FULLSTACK=1)는 목을 띄우지 않는다.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  if (process.env.QA_FULLSTACK === '1') {
    return async () => undefined;
  }
  try {
    server = await startMockAuthorApi();
  } catch {
    // 이미 떠 있는 목(로컬 반복 실행)이면 그대로 사용한다.
    const res = await fetch(`${MOCK_AUTHOR_URL}/__qa/health`).catch(() => null);
    if (!res?.ok) throw new Error('목 Author API를 시작하지 못했습니다.');
    return async () => undefined;
  }
  return async () => {
    await new Promise<void>((resolve) => {
      server?.close(() => resolve());
      setTimeout(resolve, 2000);
    });
  };
}
