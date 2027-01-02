# 멀티테넌시·과금·라이선스

## 테넌시 모델: 인스턴스 분리(silo)

고객마다 네임스페이스 1개 + 릴리스 1개(또는 단일 서버 1대)로 분리한다.
DB·Redis·Elasticsearch·오브젝트 스토리지가 고객별로 분리되므로 데이터
격리·백업·삭제·업그레이드 시점이 고객별로 독립적이다. 인스턴스 안에서는
그룹(`TENANT_GROUP`/`ASSET_TENANT_GROUP`)으로 사용자와 자산을 나눈다.

고객 인스턴스 생성은 프로비저닝 스크립트로 자동화한다.

```bash
deploy/scripts/tenant-provision.sh <tenant> <publish-host> <author-host>
# 생성물: namespace.yaml, values.yaml, secret-template.yaml(키 이름만), README.txt
kubectl apply -f tenants/<tenant>/namespace.yaml
# Secret 값을 시크릿 매니저로 채운 뒤
helm upgrade --install sunset-<tenant> deploy/helm/sunset-cms \
  --namespace sunset-<tenant> -f tenants/<tenant>/values.yaml
```

테넌트 삭제는 Helm 릴리스와 네임스페이스 삭제로 끝난다. 백업은
`MODE=kubectl NAMESPACE=sunset-<tenant> PG_POD=<pod> MINIO_POD=<pod> deploy/scripts/backup.sh`를 쓴다.

## 과금과 사용량 실측

과금은 계약·청구 프로세스로 처리하고 소프트웨어 안에 결제 기능을 두지
않는다. 계약 지표 실측은 라이선스 상태 API가 제공한다.

- `GET /api/admin/system/license` (USER_ADMIN READ): 라이선스 상태,
  고객명, 만료일, 허용 사용자 수, 현재 사용자 수, 콘텐츠 수.
- AI 토큰은 `CMS_AI_MONTHLY_TOKEN_LIMIT` 월 한도로 사용량을 제한한다.

## 라이선스 파일(오프라인 서명, 경고 모드)

```bash
# 발급(벤더): 개인키로 서명
deploy/scripts/issue-license.sh <customer> <expires YYYY-MM-DD> <maxUsers> <private-key.pem> license.json
# 고객 환경: 파일 경로와 공개키 주입
CMS_LICENSE_FILE=/etc/sunset/license.json
CMS_LICENSE_PUBLIC_KEY=<PEM 본문 Base64>
```

서명 대상은 `customer|expiresAt|maxUsers`이며 SHA256withRSA로 검증한다.
미설정·만료·서명 불일치는 기동을 막지 않고 경고 로그와 상태 API로만
알린다. 폐쇄망에서도 동작한다.

## 제품 라이선스

제품 코드는 Business Source License 1.1(BSL 1.1)입니다.
비상업적·평가·개발·테스트 목적 사용은 허용되며, 상업적 운영 사용은
별도 상용 라이선스가 필요합니다. 구성요소별 의무는
[오픈소스 라이선스 의무](open-source-licenses.md)를 보세요.
