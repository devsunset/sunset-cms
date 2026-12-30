# 거대 파일 분해 결과와 남은 부채

코드 가이드의 파일 크기 상한은 500줄이다. 백엔드 main Java 파일은 전부
상한을 지키며 검사 허용 목록은 비어 있다. 프론트는 1,000줄 이상 11개
파일을 전부 500줄 이하로 분해했고, 500줄 초과 파일 36개가
부채로 남아 있다.

## 분해 완료 (1,000줄 이상 11개)

| 파일 | 분해 방식 |
|------|-----------|
| `AssetsPage.tsx` | 배지·필터·폴더 트리·그리드·스토리지 레일·메인 뷰와 상태/액션/파생 훅 분리 |
| `AssetDetailsPanel.tsx` | 스키마 필드·고정 정보·준수 워크플로·미리보기·리사이즈·편집 탭·헤더/푸터 분리 |
| `ContentTaxonomiesPage.tsx` | 헬퍼·그룹/노드 모달·트리 행과 상태/액션 훅 분리 |
| `LexicalPlaygroundToolbar.tsx` | 옵션·포맷 명령·상태 동기화·팝오버 패널·모델 훅·뷰 2분할 |
| `ContentsPage.tsx` | 컨트롤·사이트맵 트리 패널·뷰 모델·뷰 2분할 |
| `AdminLayout.tsx` | 내비게이션 아이콘 맵 2분할·크롬 컴포넌트 분리 |
| `CommonCodePage.tsx` | 그룹/아이템 섹션·본체 모델·뷰 2분할 |
| `AssetUploadWizard.tsx` | 파일 수집 헬퍼·미리보기·상태/액션 훅·단계별 뷰 분리 |
| `useContentsPageModel.ts` | 헬퍼와 상태/액션/파생 훅 분리 |
| `GeoCitationPanel.tsx` | 헬퍼·모델 훅·뷰 2분할 |
| `EditContentStudioPage.tsx` | 헬퍼·헤더 액션·상태/액션 훅·제출 액션 빌더 분리 |

분해 원칙은 동작 유지다. 공개 컴포넌트·훅 이름과 props, API 호출, 상태
전이 순서를 바꾸지 않고 선언 이동과 모델/뷰 분리만으로 줄였다.

## 남은 500줄 초과 파일 (36개)

아래 파일은 아직 상한을 넘는다. 다음 분해 대상이며, 신규 파일은 500줄
상한을 지켜야 한다.

| 줄 | 파일 |
|---:|------|
| 963 | `frontend/apps/cms-author/src/features/content/taxonomy/components/TaxonomyContentMappingPanel.tsx` |
| 939 | `frontend/packages/cms-blocks/src/blocks/rich-text/LexicalTableActionMenuPlugin.tsx` |
| 924 | `frontend/apps/cms-author/src/features/content/studio/components/canvas/StudioCanvas.tsx` |
| 907 | `frontend/apps/cms-author/src/features/system/user/components/UserDetailPage.tsx` |
| 862 | `frontend/apps/cms-author/src/features/content/content/components/ContentFormPropertiesModalBody.tsx` |
| 854 | `frontend/apps/cms-author/src/features/inbox/notifications/components/NotificationTemplatesPage.tsx` |
| 812 | `frontend/apps/cms-author/src/features/content/studio/components/ContentStudioWorkspace.tsx` |
| 766 | `frontend/packages/ui/src/components/ui/Select.tsx` |
| 740 | `frontend/apps/cms-author/src/features/content/deploy/components/DeployApprovalReviewModal.tsx` |
| 730 | `frontend/apps/cms-author/src/features/content/content/services/content-form.ts` |
| 724 | `frontend/packages/cms-blocks/src/blocks/rich-text/LexicalTableHoverActionsV2Plugin.tsx` |
| 709 | `frontend/apps/cms-author/src/features/system/groups/components/GroupsPage.tsx` |
| 698 | `frontend/apps/cms-author/src/features/site/authors/components/AuthorsManagementPage.tsx` |
| 696 | `frontend/apps/cms-author/src/features/site/posts/components/PostsManagementPage.tsx` |
| 678 | `frontend/apps/cms-author/src/app/admin/content/approvers/page.tsx` |
| 663 | `frontend/apps/cms-author/src/features/site/geo/components/GeoScorePanel.tsx` |
| 660 | `frontend/packages/cms-blocks/src/blocks/image/Editor.tsx` |
| 644 | `frontend/apps/cms-author/src/features/stats/content/components/ContentStatsPage.tsx` |
| 632 | `frontend/apps/cms-author/src/features/content/deploy/components/DeployWizardModal.tsx` |
| 617 | `frontend/apps/cms-author/src/features/content/content/components/ContentForm.tsx` |
| 598 | `frontend/apps/cms-author/src/features/content/types/components/ContentTypesListPage.tsx` |
| 590 | `frontend/apps/cms-author/src/features/assets/asset/services/assets.ts` |
| 588 | `frontend/apps/cms-author/src/features/system/request/components/AccountRequestDetailPage.tsx` |
| 585 | `frontend/apps/cms-author/src/features/logs/audit/components/AuditLogsPage.tsx` |
| 577 | `frontend/apps/cms-author/src/features/content/content/lib/model/contents-page-shared.tsx` |
| 572 | `frontend/apps/cms-author/src/features/system/groups/components/GroupMembersModal.tsx` |
| 572 | `frontend/apps/cms-author/src/features/site/popups/components/PopupsManagementPage.tsx` |
| 562 | `frontend/apps/cms-author/src/features/content/content/services/content.ts` |
| 561 | `frontend/apps/cms-author/src/features/content/content/components/PendingApprovalsPage.tsx` |
| 554 | `frontend/apps/cms-author/src/features/site/banners/components/BannersManagementPage.tsx` |
| 549 | `frontend/apps/cms-author/src/features/system/rbac/components/RbacMenusAdminPage.tsx` |
| 535 | `frontend/apps/cms-author/src/features/assets/categories/components/AssetCategoriesPage.tsx` |
| 532 | `frontend/apps/cms-author/src/features/site/geo/components/GeoAiPanel.tsx` |
| 522 | `frontend/apps/cms-author/src/features/system/code/hooks/useCommonCodePage.ts` |
| 516 | `frontend/apps/cms-author/src/features/site/tags/components/TagsManagementPage.tsx` |
| 509 | `frontend/apps/cms-author/src/features/stats/content-usage/components/ContentUsageStatsPage.tsx` |

## 분해 원칙

- 순수 함수·상수 → 하위 컴포넌트 → 모델 훅 → 페이지 조립 순으로 나눈다.
- 큰 컴포넌트는 상태/액션/파생 훅과 뷰 컴포넌트로 나누되, 훅 호출 순서와
  조기 반환 위치를 바꾸지 않는다.
- 각 단계마다 `npm run typecheck`와 관련 테스트로 동작 유지를 확인한다.
