# RBAC 최고 관리자(SUPER_ADMIN) 권한 판정 결정

## 결정

최고 관리자(`ROLE_SUPER_ADMIN`)는 `PermBean.has(resource, action)`에서도 DB 권한 테이블
(`cms_role_permission`)을 거치지 않고 통과한다. 단, 리소스/액션이 비어 있으면 거부한다.
그 외 역할은 기존대로 DB 권한 키(`리소스:액션`) 정확 일치로 판정한다.

`isSuperAdmin()`·`canAccessUser()`의 기존 우회와 같은 기준(principal의 역할 문자열이
정확히 `ROLE_SUPER_ADMIN`)을 쓴다.

## 근거

1. **시드 의도**: 베이스라인 마이그레이션은 SUPER_ADMIN에 "전 리소스 전 액션"을 부여한다.
   전권이 설계 의도이며, 테이블 행은 그 표현일 뿐 제한 장치가 아니다.
2. **영구 잠금 방지**: RBAC 관리 API(`RbacAdminController`) 자체가
   `@perm.has('RBAC_ADMIN', ...)`로 보호된다. 메뉴 매트릭스 저장 시
   `syncRolePermissionsFromMenuMatrix`는 메뉴 `resource_code`에 해당하는 역할 권한만
   재구성하고 메뉴 없는 코드(`ASSET`, `ASSET_DAM` 등)는 보존하지만, SUPER_ADMIN의
   `RBAC_ADMIN` 행이 지워지면 권한을 되돌릴 API 자체에 접근할 수 없는 영구 잠금이 된다.
3. **신규 리소스**: 코드에 새 `@perm.has('새리소스', ...)`가 추가돼도 시드/마이그레이션이
   따라오기 전에는 최고 관리자가 자기 시스템의 새 기능에서 거부되는 모순이 생긴다.
4. **일관성**: `isSuperAdmin()`으로 보호되는 엔드포인트와 `canAccessUser()`는 이미 우회하는데
   `has()`만 DB를 거치면, 같은 최고 관리자가 화면에 따라 전권/무권한이 된다.

## 운영 규칙

- 최고 관리자 제한은 권한 테이블이 아니라 **역할 부여 자체**를 통제하는 것으로 한다.
  SUPER_ADMIN 계정은 최소 인원에게만 부여하고, 부여/회수는 감사 로그로 추적한다.
- 매트릭스 화면에서 SUPER_ADMIN의 메뉴 체크를 해제해도 API 권한은 제한되지 않는다
  (메뉴 표시/세션 권한 키 목록에만 영향을 줄 수 있다). 제한이 필요하면 역할을 낮춘다.
- 시드의 SUPER_ADMIN 전 권한 부여는 세션 권한 키 목록·메뉴 표시를 위해 유지한다.
  새 리소스를 추가할 때는 시드/마이그레이션에도 SUPER_ADMIN 행을 추가하는 것이 원칙이나,
  누락돼도 API 접근 자체는 막히지 않는다.

## 권한 캐시 반영 시점

`RbacPermissionService`의 역할별 권한 캐시는 TTL
(`cms.rbac.permission-cache-ttl-seconds`, 기본 60초)을 가진다.

- 같은 인스턴스에서 매트릭스를 저장하면 즉시 무효화되어 바로 반영된다.
- 다른 인스턴스나 DB 직접 변경은 최대 TTL(기본 60초) 안에 반영된다.
- 권한 회수도 같은 규칙을 따른다. 즉시 회수가 필요하면 해당 인스턴스 재기동 또는
  매트릭스 재저장으로 무효화한다.

## 전용 권한 코드와 기본 시드

메뉴·라우트 게이트·버튼·API는 같은 전용 코드를 사용한다. `RBAC_ADMIN`은 권한 관리 메뉴
전용이며, 아래 권한은 권한 부여 메뉴(`/admin/system/rbac/menus`)에서 역할별로 회수·재부여할 수 있다.
재부여할 때는 메뉴 access 허용과 해당 action 허용을 모두 켜야 API 권한 키가 생성된다.
통계 메뉴 3개는 `STATS` 코드를 공유하므로 회수·재부여 시 3개 메뉴를 함께 조정한다.

| 코드 | 대상 | 기본 시드 |
|---|---|---|
| `STATS:READ` | 통계 3종, 콘텐츠별 조회수 | 전 역할 |
| `CONTENT_TEMPLATE` R/C/U/D | 콘텐츠 템플릿 | EDITOR/AUTHOR 전체, REVIEWER READ·UPDATE, VIEWER READ, SUPER_ADMIN 전체 |
| `COMMON_CODE` R/C/U | 공통코드 | SUPER_ADMIN만 기본, 위임 가능 |
| `SITE_POST`, `SITE_POPUP`, `SITE_BANNER`, `SITE_AUTHOR` R/C/U/D | 게시물·팝업·배너·작성자 | EDITOR 전체, AUTHOR R/C/U, REVIEWER/VIEWER READ, SUPER_ADMIN 전체 |
| `TAXONOMY` R/C/U/D | 태그 | EDITOR 전체, AUTHOR R/C/U, SUPER_ADMIN 전체 |
| `INBOX_TEMPLATE` R/C/U/D, `EXPORT_EXCEL` | 인박스 템플릿·내보내기 | SUPER_ADMIN 전체, EDITOR R/C/U/D. 내보내기는 EDITOR 기본 시드 없음 |
| `CONTENT_DEPLOY` R/U | 발행·취소 결재 큐 | SUPER_ADMIN/EDITOR |
| `SITE_CACHE`, `SEARCH_INDEX` R/U | 캐시·검색 운영 | SUPER_ADMIN만 기본, 위임 가능 |
| `ASSET_CATEGORY` R/C/U/D | 자산 분류와 자산 메타데이터 스키마 | 기존 SUPER_ADMIN CRUD 시드 유지 |

자산 메타데이터 스키마는 전용 관리 화면이 없고 프론트는 resolve 조회만 사용하므로, 대응 메뉴가
없는 전용 코드를 새로 만들지 않고 이미 메뉴가 있는 `ASSET_CATEGORY`로 통일했다. 전용 코드를
만들면 매트릭스에서 표현할 수 없어 운영자가 위임·회수할 수 없기 때문이다.

소비자 예외는 다음 세 가지다.

- 공통코드 그룹 by-key/items 조회: 사용자 편집 화면의 그룹 드롭다운 때문에
  `COMMON_CODE:READ or USER_ADMIN:READ`를 허용하고, 시스템 전용 행은 서비스가 숨긴다.
- 콘텐츠 템플릿 목록·상세 조회: 콘텐츠 작성 화면 소비자 때문에
  `CONTENT_TEMPLATE:READ or CONTENT:READ`를 허용한다(자산 분류 OR 패턴과 동일).
- 사용자 부서 메타 조회: 본인 프로필 화면 소비자 때문에 인증 사용자에게 부서명 목록만 반환한다.

Flyway V9가 기존 DB의 메뉴 `resource_code`, 기본 시드, 영향 메뉴 15개의 access/action 매트릭스를
새 코드 기준으로 재계산한다. V1은 체크섬 검증 때문에 수정하지 않으며, 신규 설치도 V1부터 V9까지
순차 적용되어 같은 최종 상태가 된다. 코드가 바뀌지 않은 메뉴의 관리자 조정값은 건드리지 않는다.
