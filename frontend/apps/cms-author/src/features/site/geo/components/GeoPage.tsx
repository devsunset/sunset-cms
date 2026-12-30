'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';

import { GeoAiPanel } from './GeoAiPanel';
import { GeoCitationPanel } from './GeoCitationPanel';
import { GeoScorePanel } from './GeoScorePanel';

import { cn } from '@sunset/ui';

type GeoTab = 'score' | 'citation' | 'ai';

const TABS: readonly {
  value: GeoTab;
  label: string;
  description: string;
  resource: string;
}[] = [
  {
    value: 'score',
    label: 'GEO 점수',
    description: '콘텐츠별 점수, 구조화 데이터, 배포 준비 상태',
    resource: 'GEO_SCORE',
  },
  {
    value: 'citation',
    label: 'AI 인용 추적',
    description: '엔진별 인용률, 질의 세트, 인용 기록',
    resource: 'GEO_CITATION',
  },
  { value: 'ai', label: 'AI 글쓰기', description: '요약·FAQ 생성과 승인 검토', resource: 'GEO_AI' },
];

export function GeoPage() {
  const searchParams = useSearchParams();
  const { session, loading } = useRbacSession();
  const visibleTabs = useMemo(
    () =>
      loading
        ? TABS
        : TABS.filter((t) => canPermission(session, t.resource, 'READ')),
    [loading, session],
  );
  const requested = searchParams?.get('tab');
  const initialTab: GeoTab =
    requested === 'citation' || requested === 'ai' ? requested : 'score';
  const [tab, setTab] = useState<GeoTab>(initialTab);
  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((t) => t.value === tab)) {
      setTab(visibleTabs[0].value);
    }
  }, [tab, visibleTabs]);
  const activeTab = visibleTabs.find((t) => t.value === tab);

  if (!loading && visibleTabs.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-muted p-4 text-sm text-amber-800">
        GEO 기능을 사용할 권한이 없습니다. 관리자에게 GEO 권한 부여를
        요청하세요.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <div
          className="grid gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
          style={{
            gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))`,
          }}
          role="tablist"
          aria-label="GEO 메뉴"
        >
          {visibleTabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              className={cn(
                'min-h-10 rounded-lg px-1 py-2 text-xs font-semibold leading-tight transition-colors [word-break:keep-all] sm:px-2 sm:text-sm',
                tab === t.value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
              onClick={() => setTab(t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {activeTab ? (
          <p className="mt-2 text-xs text-slate-500">{activeTab.description}</p>
        ) : null}
      </div>

      {tab === 'score' ? <GeoScorePanel /> : null}
      {tab === 'citation' ? <GeoCitationPanel /> : null}
      {tab === 'ai' ? <GeoAiPanel /> : null}
    </div>
  );
}
