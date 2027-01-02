# Kubernetes 설치 (Helm)

운영 배포는 Helm 차트 `deploy/helm/sunset-cms`를 사용합니다. 고객(테넌트)마다 네임스페이스 1개 + 릴리스 1개가 기본 모델입니다. 인프라(PostgreSQL/Redis/Elasticsearch/오브젝트 스토리지)는 차트에 포함되지 않으며, 관리형 서비스를 우선 권고합니다. 접속 정보는 values의 `config`로, 비밀은 외부에서 만든 Secret으로 주입합니다.

## 사전 요구사항

- Kubernetes 1.27 이상, Helm 3, Ingress 컨트롤러
- HPA를 쓰려면 metrics-server(또는 동등한 resource-metrics 제공자). 없으면 HPA가 CPU를 읽지 못해 스케일하지 않습니다
- NetworkPolicy를 실제로 강제하는 CNI. 강제하지 않는 CNI에서는 정책이 있어도 트래픽이 차단되지 않습니다
- 6개 이미지(api-author/api-publish/worker/fe-author/fe-publish/publish-proxy)를 접근 가능한 레지스트리에 푸시 (`values.image.registry`, `tag`)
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
  --from-literal=CMS_REVALIDATE_SECRET='...' \
  --from-literal=CMS_BOOTSTRAP_ADMIN_PASSWORD='...'
```

External Secrets Operator를 쓰면 `externalSecrets.enabled=true`와 `secretStoreRef`, `remoteKey`를 설정해 같은 이름의 Secret을 동기화하세요.

## 2. 고객별 values 작성과 설치

기본 `values.yaml`은 예시 값(`www.example.com`, `postgres`, `minio` 등)이라 그대로 설치하면 동작하지 않는다. 최소한 아래 항목을 고객 환경에 맞게 덮어써야 한다.

```yaml
# customer1-values.yaml (예시. 비밀값은 넣지 않는다)
image:
  registry: registry.example.com/sunset   # 6개 이미지를 푸시한 레지스트리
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

- 최초 관리자 ID는 차트에서 바꿀 수 없어 기본값 `admin`이다. 비밀번호는 Secret의 `CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)로 주입하고, 관리자 생성 후 Secret에서 제거한다(선택 키라 제거해도 기동된다).
- GEO AI 글쓰기·인용 추적은 values의 `config.ai*`/`config.geoCitation*` 값과 Secret의 API 키(`CMS_AI_API_KEY`, `CMS_GEO_CITATION_<ENGINE>_API_KEY`)로 설정한다. 설정하지 않으면 해당 기능은 비활성 상태다.
- TLS는 Ingress에서 종단하는 구성이 기본이며, 이 구성에서도 HSTS는 붙습니다. 공개 사이트는 publish-proxy가 `X-Forwarded-Proto: https`를 보고 `Strict-Transport-Security`를 내보내고, 관리자 포털은 프론트엔드가 운영 모드에서 직접 내보냅니다. Ingress 컨트롤러의 HSTS 어노테이션을 추가로 켜면 헤더가 중복되므로 켜지 마세요.
- 백엔드 자체 TLS(클러스터 내부 구간 암호화)가 필요하면 아래 세 가지를 함께 설정합니다. 하나라도 빠지면 차트가 렌더링 단계에서 실패합니다.
  - `config.serverSslEnabled=true`
  - `config.serverSslKeystoreSecretName`: `keystore.p12`(PKCS12) 키를 가진 Secret. 인증서 SAN에 이 릴리스의 api-author·api-publish Service 이름(예: 릴리스 `sunset`이면 `sunset-sunset-cms-api-author`, `sunset-sunset-cms-api-publish`)이 모두 들어가야 합니다. 키스토어 비밀번호는 기존 Secret의 `SERVER_SSL_KEY_STORE_PASSWORD`에 넣으며, TLS를 켠 상태에서는 필수입니다.
  - `config.serverSslCaSecretName`: 발급 CA의 PEM을 `ca.crt` 키로 가진 Secret. 프론트엔드에 `NODE_EXTRA_CA_CERTS`로 마운트되어 백엔드 인증서를 검증합니다.
  - 켜면 백엔드 프로브가 HTTPS로 바뀌고 프론트→API 주소가 `https://`로 바뀝니다. 인증서·CA를 교체할 때는 `config.serverSslSecretVersion` 값을 바꿔 `helm upgrade`하거나 Reloader를 설치하세요(Tomcat·Node 모두 기동 시점에만 읽습니다).
  - mTLS(`client-auth: need`)는 차트가 지원하지 않습니다. kubelet 프로브와 프론트엔드가 클라이언트 인증서를 제시할 수 없어 프로브가 깨지기 때문이며, `config.serverSslClientAuth`에 `none` 외의 값을 넣으면 렌더링이 실패합니다. 트러스트스토어 비밀번호도 필요하지 않습니다.


```bash
helm lint deploy/helm/sunset-cms
helm template sunset deploy/helm/sunset-cms -f customer1-values.yaml | head
helm install sunset deploy/helm/sunset-cms \
  -n sunset-customer1 -f customer1-values.yaml
kubectl -n sunset-customer1 get pods,svc,ingress
```

- 마이그레이션 Job이 pre-install/pre-upgrade 훅으로 먼저 실행되어 Flyway 마이그레이션을 적용한 뒤 앱 Pod가 기동됩니다. 훅은 차트 ConfigMap/ServiceAccount가 생기기 전에 실행되므로 Job은 설정값을 인라인으로 갖고 기본 ServiceAccount를 씁니다. Secret은 설치 전에 존재해야 합니다(수동 생성 또는 External Secrets 동기화 — ExternalSecret도 마이그레이션보다 먼저 실행되는 훅으로 렌더링됩니다. 단, 훅 리소스는 `helm uninstall`로 지워지지 않으므로 폐기 시 ExternalSecret과 대상 Secret을 수동 삭제하세요).
- worker는 1개로 고정됩니다(values 스키마가 강제). Quartz JDBC 클러스터가 잡의 단일 실행을 보장합니다.
- HPA는 api-publish, fe-publish, fe-author, publish-proxy에 적용됩니다.
- 공개 트래픽은 Ingress → publish-proxy(nginx 캐시·압축·보안 헤더) → fe-publish 순으로 흐릅니다. 검색·API 응답은 캐시하지 않습니다.
- 이중화: api-publish/fe-publish/publish-proxy는 기본 2 replica + HPA + PDB로 뜨고, fe-author를 포함해 노드 분산(topology spread)이 적용됩니다. publish-proxy는 fe-publish의 headless Service를 DNS로 주기적으로 다시 해석해 replica IP 전부를 업스트림 피어로 갖고, 연결 오류/타임아웃 시 다른 replica로 우회합니다(멱등 요청만 재전송되며 배너 이벤트·조회수 같은 POST는 재전송하지 않습니다). 스탠드얼론 compose/Quadlet은 각 1개 단일 구성이라 우회 대상이 없고, 헬스체크와 자동 재시작으로 복구합니다.
- NetworkPolicy: edge(publish-proxy/fe-author)는 Ingress 네임스페이스와 릴리스 내부에서, internal(api/worker/fe-publish/migration)은 릴리스 내부에서만 접근할 수 있습니다. 운영에서는 `networkPolicy.ingressNamespaceLabels`를 Ingress 컨트롤러 네임스페이스 라벨로, `networkPolicy.dataEgressCidrs`를 실제 데이터 서비스 대역으로 좁히세요(기본값은 edge 전체 네임스페이스 허용 + egress 0.0.0.0/0이나 포트는 데이터 서비스 포트로 제한됩니다).
- readiness 프로브는 각 Pod 자체 상태만 봅니다(백엔드 actuator readiness, 프론트 `/api/health`, 프록시 `/nginx-health`). 하위 의존성 장애는 Pod Ready 상태에 반영되지 않으므로, 각 백엔드의 health와 로그로 확인하세요.
- TLS는 Ingress에서 종단합니다. nginx 자체 TLS가 필요하면 `services.publishProxy.tlsSecretName`에 인증서 Secret을 지정하세요(Service에 https 포트가 열립니다). Ingress 트래픽까지 nginx HTTPS 포트로 보내려면 `ingress.publish.useProxyTls=true`와 함께 컨트롤러가 백엔드에 HTTPS로 접속하도록 어노테이션을 추가하세요(예: ingress-nginx `nginx.ingress.kubernetes.io/backend-protocol: "HTTPS"`). 인증서 교체 시에는 Reloader가 있으면 자동 롤아웃되고, 없으면 `services.publishProxy.tlsSecretVersion` 값을 바꿔 `helm upgrade`하세요. Ingress 뒤에서 실제 클라이언트 IP가 필요하면 `services.publishProxy.trustedProxies`에 Ingress 컨트롤러 Pod 대역 CIDR을 지정하세요(`X-Forwarded-Proto`는 항상 보존되며, Ingress에서 TLS를 종단한 경우 publish-proxy가 이 값을 보고 HSTS를 붙입니다). 백엔드 자체 TLS는 위 주의 항목의 세 가지 설정(`serverSslEnabled`·키스토어 Secret·CA Secret)을 함께 지정하세요. 포트는 그대로 두고 프로브 scheme과 프론트→API 주소가 차트에서 함께 바뀝니다.

## 업그레이드와 롤백

```bash
helm upgrade sunset deploy/helm/sunset-cms -n sunset-customer1 -f customer1-values.yaml
helm history sunset -n sunset-customer1
helm rollback sunset <이전 리비전> -n sunset-customer1
```

마이그레이션은 하위 호환을 유지하는 것을 원칙으로 합니다. 호환이 깨지는 릴리스는 릴리스 노트에 명시하고, 롤백 전에 백업 복원이 필요합니다.

## 설치 후 확인 순서

1. `kubectl -n sunset-customer1 get pods`에서 마이그레이션 Job 완료와 6개 Deployment의 Pod가 모두 Ready인지 확인.
2. Ingress 주소로 공개 사이트와 관리자 포털 접속, 최초 관리자 로그인, 비밀번호 강제 변경.
3. 콘텐츠 1건 작성·발행 후 공개 사이트 조회와 검색 반영 확인.
4. `helm rollback`은 차트 리소스만 되돌리고 DB 마이그레이션은 되돌리지 않는다. 하위 호환이 깨지는 릴리스의 롤백은 백업 복원이 경로다 (`docs/operations/upgrade-rollback.md`).
