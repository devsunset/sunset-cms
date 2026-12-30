'use client';

import { CmsErrorPage } from '@sunset/cms-common';

export default function PublishRootError({
  error: _error,
  reset,
}: Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>) {
  return <CmsErrorPage onRetry={reset} className="sunset-screen-error" />;
}
