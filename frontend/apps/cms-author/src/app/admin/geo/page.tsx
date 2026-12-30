'use client';

import { Suspense } from 'react';

import { GeoPage } from '@/features/site/geo/components/GeoPage';

export default function AdminGeoPage() {
  return (
    <Suspense fallback={null}>
      <GeoPage />
    </Suspense>
  );
}
