# Kubernetes 설치 (Helm)

운영 배포는 Helm 차트 `deploy/helm/sunset-cms`를 사용합니다.
고객(테넌트)마다 네임스페이스 1개 + 릴리스 1개가 기본 모델입니다.
인프라(PostgreSQL/Redis/Elasticsearch/오브젝트 스토리지)는 차트에 포함되지
않으며, 관리형 서비스를 우선 권고합니다. 접속 정보는 values의 `config`로,
비밀은 외부에서 만든 Secret으로 주입합니다.

## 사전 요구사항

- Kubernetes 1.27 이상, Helm 3, Ingress 컨트롤러
- 5개 이미지를 접근 가능한 레지스트리에 푸시 (`values.image.registry`, `tag`)
- PostgreSQL 17, Redis 7, Elasticsearch 8.17, S3 호환 스토리지 준비

## 1. Secret 생성 (값은 차트에 넣지 않음)

```bash
kubectl create namespace sunset-customer1
kubectl -n sunset-customer1 create secret generic sunset-cms-secrets \
  --from-literal=SPRING_DATASOURCE_PASSWORD='...' \
  --from-literal=SPRING_DATA_REDIS_PASSWORD='...' \
  --from-literal=ELASTICSEARCH_PASSWORD='...' \
  --from-literal=STORAGE_CLOUD_ACCESS_KEY='...' \
  --from-literal=STORAGE_CLOUD_SECRET_KEY='...' \
  --from-literal=CMS_AUTH_PASSWORD_PEPPER='...' \
  --from-literal=CMS_STORAGE_SIGNED_URL_SECRET='...' \
  --from-literal=AUTH_SECRET='...' \
  --from-literal=CMS_BOOTSTRAP_ADMIN_PASSWORD='...'
```

External Secrets Operator를 쓰면 `externalSecrets.enabled=true`와
`secretStoreRef`, `remoteKey`를 설정해 같은 이름의 Secret을 동기화하세요.

## 2. 고객별 values 작성과 설치

```bash
helm lint deploy/helm/sunset-cms
helm template sunset deploy/helm/sunset-cms -f customer1-values.yaml | head
helm install sunset deploy/helm/sunset-cms \
  -n sunset-customer1 -f customer1-values.yaml
kubectl -n sunset-customer1 get pods,svc,ingress
```

- 마이그레이션 Job이 pre-install/pre-upgrade 훅으로 먼저 실행되어 Flyway
  마이그레이션을 적용한 뒤 앱 Pod가 기동됩니다.
- worker는 1개로 고정됩니다(values 스키마가 강제). Quartz JDBC 클러스터가
  단일 실행을 보장하지만, 잡 멱등성 감사 전까지 HA로 늘리지 않습니다.
- HPA는 api-publish, fe-publish, fe-author에만 적용됩니다.
- TLS는 Ingress에서 종단합니다. 백엔드 자체 TLS가 필요하면 키스토어를
  마운트하고 `config.serverSslEnabled=true`와 포트 설정을 조정하세요.

## 업그레이드와 롤백

```bash
helm upgrade sunset deploy/helm/sunset-cms -n sunset-customer1 -f customer1-values.yaml
helm history sunset -n sunset-customer1
helm rollback sunset <이전 리비전> -n sunset-customer1
```

마이그레이션은 하위 호환을 유지하는 것을 원칙으로 합니다. 호환이 깨지는
릴리스는 릴리스 노트에 명시하고, 롤백 전에 백업 복원이 필요합니다.
