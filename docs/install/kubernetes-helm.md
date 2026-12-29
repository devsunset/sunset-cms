# Kubernetes 설치 (Helm)

운영 배포는 Helm 차트 `deploy/helm/sunset-cms`를 사용합니다.
고객(테넌트)마다 네임스페이스 1개 + 릴리스 1개가 기본 모델입니다.
인프라(PostgreSQL/Redis/Elasticsearch/오브젝트 스토리지)는 차트에 포함되지
않으며, 관리형 서비스를 우선 권고합니다. 접속 정보는 values의 `config`로,
비밀은 외부에서 만든 Secret으로 주입합니다.

## 사전 요구사항

- Kubernetes 1.27 이상, Helm 3, Ingress 컨트롤러
- 5개 이미지를 접근 가능한 레지스트리에 푸시 (`values.image.registry`, `tag`)
- PostgreSQL 17, Redis 7.4, Elasticsearch 9.6.0, S3 호환 스토리지(Silo 등) 준비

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

기본 `values.yaml`은 예시 값(`www.example.com`, `postgres`, `minio` 등)이라
그대로 설치하면 동작하지 않는다. 최소한 아래 항목을 고객 환경에 맞게
덮어써야 한다.

```yaml
# customer1-values.yaml (예시. 비밀값은 넣지 않는다)
image:
  registry: registry.example.com/sunset   # 5개 이미지를 푸시한 레지스트리
  tag: "0.1.0"                            # 제품 버전. latest 금지
  pullSecrets:
    - name: registry-pull-secret          # 사설 레지스트리인 경우
config:
  datasourceUrl: "jdbc:postgresql://<관리형 PG 호스트>:5432/sunset-cms"
  datasourceUsername: cms_user
  redisHost: <Redis 호스트>
  elasticsearchHost: <ES 호스트>
  elasticsearchScheme: https              # ES가 평문이면 http로 명시
  elasticsearchUsername: elastic          # 운영에서는 최소 권한 전용 계정 권고
  storageEndpoint: "https://<S3 호환 엔드포인트>"
  storagePublicEndpoint: "https://<브라우저가 접속하는 스토리지 엔드포인트>"  # 내부 호스트명이면 필수, 같으면 비움
  storageBucket: cms-files
  corsAllowedOrigins: "https://www.example.com,https://author.example.com"  # 비우면 CORS가 깨진다
  authUrl: "https://author.example.com"   # 관리자 포털 공개 origin
ingress:
  publish: { host: www.example.com, tlsSecretName: www-tls }
  author:  { host: author.example.com, tlsSecretName: author-tls }
```

주의:

- 최초 관리자 ID는 차트에서 바꿀 수 없어 기본값 `admin`이다.
  비밀번호는 Secret의 `CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)로 주입하고,
  관리자 생성 후 Secret에서 제거한다(선택 키라 제거해도 기동된다).
- GEO AI 글쓰기·인용 추적용 `CMS_AI_*`/`CMS_GEO_*` 환경 변수는 차트에
  없어서 해당 기능은 비활성 상태로 뜬다. 필요하면 차트 확장이 선행돼야 한다.
- `config.serverSslEnabled`를 `true`로 바꾸는 것만으로는 백엔드 TLS가
  켜지지 않는다. 키스토어 마운트와 `SERVER_SSL_*_PASSWORD` 주입이
  차트에 없으므로, TLS는 Ingress에서 종단하는 구성을 전제로 한다.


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
- HPA는 api-publish, fe-publish, fe-author, publish-proxy에 적용됩니다.
- 공개 트래픽은 Ingress → publish-proxy(nginx 캐시·압축·보안 헤더) →
  fe-publish 순으로 흐릅니다. 검색·개인화·A/B·API 응답은 캐시하지
  않습니다.
- 이중화: publish-proxy와 fe-publish 모두 기본 2 replica + HPA + PDB로
  뜨고, 노드 분산(topology spread)이 적용됩니다. nginx는 업스트림 DNS를
  주기적으로 다시 해석하고 오류 시 다른 replica로 우회합니다.
  스탠드얼론 compose/Quadlet은 단일 구성으로 기동되며, 헬스체크와
  자동 재시작으로 복구합니다.
- TLS는 Ingress에서 종단합니다. nginx 자체 TLS가 필요하면
  `services.publishProxy.tlsSecretName`에 인증서 Secret을 지정하세요. 백엔드 자체 TLS가 필요하면 키스토어를
  마운트하고 `config.serverSslEnabled=true`와 포트 설정을 조정하세요.

## 업그레이드와 롤백

```bash
helm upgrade sunset deploy/helm/sunset-cms -n sunset-customer1 -f customer1-values.yaml
helm history sunset -n sunset-customer1
helm rollback sunset <이전 리비전> -n sunset-customer1
```

마이그레이션은 하위 호환을 유지하는 것을 원칙으로 합니다. 호환이 깨지는
릴리스는 릴리스 노트에 명시하고, 롤백 전에 백업 복원이 필요합니다.

## 설치 후 확인 순서

1. `kubectl -n sunset-customer1 get pods`에서 마이그레이션 Job 완료와
   5개 Deployment의 Pod가 모두 Ready인지 확인.
2. Ingress 주소로 공개 사이트와 관리자 포털 접속, 최초 관리자 로그인,
   비밀번호 강제 변경.
3. 콘텐츠 1건 작성·발행 후 공개 사이트 조회와 검색 반영 확인.
4. `helm rollback`은 차트 리소스만 되돌리고 DB 마이그레이션은 되돌리지
   않는다. 하위 호환이 깨지는 릴리스의 롤백은 백업 복원이 경로다
   (`docs/operations/upgrade-rollback.md`).
