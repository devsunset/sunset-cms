# 개발 환경 설치 (Podman Compose)

Docker는 사용하지 않습니다. 로컬 개발은 Podman Compose 하나로 전체 스택을 띄웁니다.

## 사전 요구사항

- Podman 4 이상 (Windows는 Podman Desktop, macOS는 `podman machine init && podman machine start`)
- `podman compose` 명령 사용 가능 여부 확인: `podman compose version`
- Elasticsearch용 호스트 설정: `vm.max_map_count`를 262144 이상으로 설정
  (Linux: `sudo sysctl -w vm.max_map_count=262144`)

## 전체 스택 실행

```bash
cp deploy/compose/.env.example deploy/compose/.env
# deploy/compose/.env의 빈 값을 실제 값으로 채운다. 비밀 생성: openssl rand -hex 32
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d --build
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env ps
```

- 공개 사이트: http://localhost:3000
- 관리자 포털: http://localhost:3001 (최초 관리자 ID `admin`, 비밀번호는
  `CMS_BOOTSTRAP_ADMIN_PASSWORD`. 첫 로그인 시 강제 변경됩니다.)
- 백엔드/인프라 포트는 `127.0.0.1`에만 공개됩니다.

## 인프라만 실행하고 앱은 호스트에서 개발

```bash
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env up -d postgres redis elasticsearch minio
cd backend && ./gradlew :cms-api-author:bootRun   # 별도 터미널에서 publish/worker도 실행
cd frontend && npm ci && npm run dev:author       # 별도 터미널에서 dev:publish
```

## 종료와 초기화

```bash
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down
# 데이터까지 삭제 (주의: 복구 불가)
podman compose -f deploy/compose/compose.yaml --env-file deploy/compose/.env down -v
```

## 비밀 관리

- `deploy/compose/.env`는 커밋 금지입니다(`.gitignore`가 `.env*`를 차단).
- 필수 변수가 없으면 기동이 실패합니다. 기본값 비밀은 없습니다.
- 변수 목록은 `docs/operations/environment-variables.md`를 보세요.
