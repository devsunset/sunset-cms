'use client';

/**
 * 자산 목록·저장소 탐색·검색·Facet·상세가 한 화면에 모여 있다.
 *
 * 읽는 순서(데이터 흐름):
 * 1. URL `searchParams` ↔ 로컬 필터 상태 동기화(새로고침·공유 링크 대응).
 * 2. 저장소 그룹·연·월·일 + Facet + 검색어 → `useAssets` / `useAssetFacets`에 같은 스코프로 전달.
 * 3. 왼쪽 레일: `useAssetFolders` 결과를 `buildEffectiveTree`로 트리 UI용 구조로 변환.
 * 4. 본문: 그리드·리스트, 선택 시 일괄 작업, 카드 클릭 시 상세 `AssetDetailsPanel`.
 *
 * API·쿼리스트링 의미는 `services/assets.ts`, React Query 키는 `hooks/useAssets.ts` 등과 대응한다.
 */


import { AssetsPageMain } from './AssetsPageMainView';


export function AssetsPage() {
  return <AssetsPageMain />;
}
