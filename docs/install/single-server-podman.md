# 단일 서버 설치 (루트리스 Podman + Quadlet)

단일 서버 운영은 루트리스 Podman과 systemd 사용자 유닛(Quadlet)으로 합니다.
서버 재부팅 후 자동 기동되고, 로그는 journald로 수집됩니다.

## 사전 요구사항

- Linux 서버, Podman 4 이상, systemd 사용자 세션
- `vm.max_map_count >= 262144` (Elasticsearch)
- 리버스 프록시(Caddy/nginx 등)에서 TLS 종단. 백엔드는 프록시 뒤에서
  평문 HTTP로 동작합니다(`SERVER_SSL_ENABLED=false`가 유닛에 설정됨).
  백엔드 자체 TLS가 필요하면 키스토어를 마운트하고 유닛의 환경 변수를 바꾸세요.

## 1. 이미지 빌드

```bash
podman build -f deploy/container/Containerfile.backend --build-arg MODULE=cms-api-author --build-arg PORT=8081 -t localhost/sunset-cms-api-author:latest .
podman build -f deploy/container/Containerfile.backend --build-arg MODULE=cms-api-publish --build-arg PORT=8082 -t localhost/sunset-cms-api-publish:latest .
podman build -f deploy/container/Containerfile.backend --build-arg MODULE=cms-worker --build-arg PORT=8093 -t localhost/sunset-cms-worker:latest .
podman build -f deploy/container/Containerfile.frontend --build-arg APP=cms-author --build-arg PORT=3001 -t localhost/sunset-cms-fe-author:latest .
podman build -f deploy/container/Containerfile.frontend --build-arg APP=cms-publish --build-arg PORT=3000 -t localhost/sunset-cms-fe-publish:latest .
```

운영에서는 `latest` 대신 제품 버전 태그를 쓰고, 유닛 파일의 이미지 태그를 맞추세요.

## 2. 비밀 등록과 유닛 설치

```bash
cp deploy/compose/.env.example deploy/compose/.env   # 실제 값으로 채운다
deploy/scripts/quadlet-install.sh deploy/compose/.env
```

스크립트는 값을 `podman secret`으로 저장하고(유닛 파일에는 비밀 없음),
Quadlet 유닛 14개를 `~/.config/containers/systemd/`에 복사한 뒤
`systemctl --user daemon-reload`와 linger를 설정합니다.

## 3. 기동과 확인

```bash
systemctl --user start sunset-fe-author sunset-fe-publish
systemctl --user status 'sunset-*'
journalctl --user -u sunset-api-author -f
curl -s http://127.0.0.1:8081/actuator/health/liveness
curl -s http://localhost:3000/api/health
```

의존 관계(`Requires=`)로 인프라 → 백엔드 → 프론트 순으로 함께 기동됩니다.
관리자 포털에서 최초 관리자로 로그인해 비밀번호를 변경하세요.
변경 후에는 `CMS_BOOTSTRAP_ADMIN_PASSWORD` 비밀을 제거해도 됩니다.

## 업데이트와 롤백

```bash
# 새 이미지 빌드(버전 태그) 후 유닛의 Image 태그를 바꾸고 재시작
systemctl --user daemon-reload
systemctl --user restart sunset-api-author sunset-api-publish sunset-worker sunset-fe-author sunset-fe-publish
# 롤백은 이전 태그로 되돌리고 같은 명령을 실행한다.
# DB 마이그레이션은 author 기동 시 Flyway가 적용한다. 하위 호환이 깨지는
# 마이그레이션은 릴리스 노트에 명시되며, 그 경우 백업 복원이 롤백 경로다.
```

## 장애 대응

- 서비스가 반복 재시작하면 `journalctl --user -u <유닛> -n 200`으로 원인 확인.
- 헬스체크 실패는 `podman healthcheck run <컨테이너>`로 재현.
- 백업/복원은 `docs/operations/backup-restore.md`를 보세요.
