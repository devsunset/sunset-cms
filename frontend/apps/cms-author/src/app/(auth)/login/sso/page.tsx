import { Suspense } from 'react';

import { SsoCallbackPage } from '@/features/auth/components/SsoCallbackPage';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SsoCallbackPage />
    </Suspense>
  );
}
