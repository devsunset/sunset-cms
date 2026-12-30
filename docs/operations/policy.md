# 운영 정책

제품 운영 정책이다. 설정으로 바꿀 수 있는 항목은 환경 변수
이름을 함께 적는다.

## 자기 승인

- 요청자 자기 승인 방지가 기본 ON이다(`CMS_APPROVAL_PREVENT_SELF_APPROVAL=true`).
- 단일 최고 관리자 예외도 기본 ON이다
  (`CMS_APPROVAL_ALLOW_SINGLE_ADMIN_SELF_APPROVAL=true`). 활성
  SUPER_ADMIN이 한 명뿐이고 그 본인이 승인자이면 자기 승인을 허용해
  승인자 부재로 업무가 영구히 막히지 않게 한다. 예외를 끄려면 이 값을
  `false`로 설정한다.

## 직접 발행 권한

직접 발행·예약 발행·아카이브는 `CONTENT:PUBLISH` 권한으로 별도 분리한다.
작성·수정(`CONTENT:UPDATE`)이나 결재 승인(`CONTENT:APPROVE`) 권한만으로는
직접 발행할 수 없다. 권한 부여는 권한 관리 메뉴에서 역할별로 조정한다.

## 지원 언어와 URL

- 지원 언어는 한국어(KO)와 영어(EN)다.
- 공개 사이트 URL은 슬러그 기반을 유지한다. 언어 접두사를 붙이지 않는다.
  표시 언어는 KO/EN 버튼 선택(쿠키)이 결정하고, 선택이 없으면 브라우저
  언어 순으로 판단한다. 옛 `/ko/...`, `/en/...` 주소는 선택 언어를
  저장하고 접두사 없는 슬러그 주소로 보낸다.
- 언어 전환 버튼은 현재 슬러그 경로·쿼리·해시를 유지한 채 전체 문서를
  다시 불러온다. 헤더·푸터·메뉴·코딩 화면·목록 문구와 활성 언어 표시가
  함께 바뀐다.
- 메뉴별 목록은 선택 언어 콘텐츠만 보여 준다. 언어 미지정 콘텐츠는
  한국어로 간주한다.

## 휴지통 보존

콘텐츠 휴지통 보존 기간은 30일이다
(`CMS_CONTENT_TRASH_RETENTION_DAYS=30`). 경과한 항목은 worker가 자동
영구 삭제한다.

## A/B 테스트 최소 노출

배너 A/B 승자 자동 판정은 변형별 최소 노출 각 1,000회에 도달한 뒤에만
한다(`CMS_BANNER_AB_AUTO_WINNER_MIN_IMPRESSIONS=1000`). 동률이면 보류한다.

## 라이선스 구성

제품 코드는 Apache License 2.0이며, Redis·Elasticsearch·Silo 등 별도
구성요소는 각 라이선스 조건 안에서 무수정 별도 프로세스로 사용한다. 고지는 `THIRD-PARTY-NOTICES.md`와
`docs/commercial/open-source-licenses.md`를 따르고, SBOM은 CI가
CycloneDX로 생성한다.
