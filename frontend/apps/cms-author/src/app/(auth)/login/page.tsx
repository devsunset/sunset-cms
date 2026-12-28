import { SignInForm } from '@/features/auth/components/SignInForm';
import { normalizeCallbackUrl } from '@/shared/lib/callback-url';

type LoginPageProps = Readonly<{
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}>;

/** `useSearchParams` + Suspense 대신 서버에서 callbackUrl 전달 — E2E/봇에서 클라이언트 대기 없이 폼 표시 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const sp = await searchParams;
  const defaultCallbackUrl = normalizeCallbackUrl(sp.callbackUrl);
  return <SignInForm defaultCallbackUrl={defaultCallbackUrl} />;
}
