# 단일 서버 설치 (루트리스 Podman + Quadlet)

단일 서버 운영은 루트리스 Podman과 systemd 사용자 유닛(Quadlet)으로 합니다.
서버 재부팅 후 자동 기동되고, 로그는 journald로 수집됩니다.

## 사전 요구사항

- Linux 서버, Podman 4 이상, systemd 사용자 세션
- `vm.max_map_count >= 262144` (Elasticsearch)
- 공개 사이트 앞단에는 nginx 리버스 프록시(`sunset-publish-proxy`)가
  기본 포함됩니다. 정적 자산·공개 페이지 캐시, gzip/brotli 압축, 보안
  헤더를 맡고, 검색·개인화·A/B·API 응답은 캐시하지 않습니다. TLS는
  인증서를 마운트하고 `NGINX_TLS_CERT`/`NGINX_TLS_KEY`를 설정하면
  켜지며, 기본은 HTTP(3000) 기동입니다. 관리자 포털 TLS는 별도
  리버스 프록시에서 종단하세요.
- 도메인 2개(공개 사이트, 관리자 포털)와 DNS, 방화벽에서 80/443만 개방.
  공개 포트(3000)는 nginx 프록시가 열고, publish 프론트 자체는 호스트
  포트를 열지 않습니다.

## 1. 이미지 빌드

```bash
podman build -f deploy/container/Containerfile.backend --build-arg MODULE=cms-api-author --build-arg PORT=8081 -t localhost/sunset-cms-api-author:latest .
podman build -f deploy/container/Containerfile.backend --build-arg MODULE=cms-api-publish --build-arg PORT=8082 -t localhost/sunset-cms-api-publish:latest .
podman build -f deploy/container/Containerfile.backend --build-arg MODULE=cms-worker --build-arg PORT=8093 -t localhost/sunset-cms-worker:latest .
podman build -f deploy/container/Containerfile.frontend --build-arg APP=cms-author --build-arg PORT=3001 -t localhost/sunset-cms-fe-author:latest .
podman build -f deploy/container/Containerfile.frontend --build-arg APP=cms-publish --build-arg PORT=3000 -t localhost/sunset-cms-fe-publish:latest .
podman build -f deploy/container/Containerfile.nginx -t localhost/sunset-cms-publish-proxy:latest .
```

운영에서는 `latest` 대신 제품 버전 태그를 쓰고, 유닛 파일의 이미지 태그를 맞추세요.

## 2. 비밀 등록과 유닛 설치

```bash
cp deploy/compose/.env.example deploy/compose/.env   # 실제 값으로 채운다
deploy/scripts/quadlet-install.sh deploy/compose/.env
```

스크립트는 값을 `podman secret`으로 저장하고(유닛 파일에는 비밀 없음),
Quadlet 유닛 15개를 `~/.config/containers/systemd/`에 복사한 뒤
`systemctl --user daemon-reload`와 linger를 설정합니다.

## 3. 기동과 확인

```bash
systemctl --user start sunset-fe-author sunset-publish-proxy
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
systemctl --user restart sunset-api-author sunset-api-publish sunset-worker sunset-fe-author sunset-fe-publish sunset-publish-proxy
# 롤백은 이전 태그로 되돌리고 같은 명령을 실행한다.
# DB 마이그레이션은 author 기동 시 Flyway가 적용한다. 하위 호환이 깨지는
# 마이그레이션은 릴리스 노트에 명시되며, 그 경우 백업 복원이 롤백 경로다.
```

## 장애 대응

- 서비스가 반복 재시작하면 `journalctl --user -u <유닛> -n 200`으로 원인 확인.
- 헬스체크 실패는 `podman healthcheck run <컨테이너>`로 재현.
- 백업/복원은 `docs/operations/backup-restore.md`를 보세요.

## 설치 전에 유닛에서 반드시 바꿀 값 (현재 기본값의 한계)

아래는 `deploy/quadlet/*.container` 기본값 그대로는 운영 도메인에서
동작하지 않거나 기동이 실패할 수 있는 항목이다. 설치 스크립트로 유닛을
복사한 뒤 `~/.config/containers/systemd/`의 사본을 수정하고
`systemctl --user daemon-reload`를 실행한다.

1. `sunset-fe-author.container`의 `AUTH_URL=http://localhost:3001`을
   관리자 포털의 실제 공개 origin(예: `https://author.example.com`)으로 바꾼다.
   바꾸지 않으면 로그인 쿠키·리다이렉트가 깨진다.
2. 백엔드 3개 유닛(author/publish/worker)에 `CORS_ALLOWED_ORIGINS`가 없다.
   prod 프로필은 기본값 없이 이 변수를 요구하므로, 각 유닛에
   `Environment=CORS_ALLOWED_ORIGINS=https://www.example.com,https://author.example.com`
   형태로 허용 origin을 추가한다.
3. prod 프로필은 `SERVER_SSL_KEY_STORE_PASSWORD`와
   `SERVER_SSL_TRUST_STORE_PASSWORD`도 기본값 없이 요구한다.
   `SERVER_SSL_ENABLED=false`인 상태에서도 플레이스홀더 해석이 실패할 수
   있으므로(미확인), 두 값을 `podman secret`으로 등록해 유닛에
   `Secret=...,type=env,target=SERVER_SSL_KEY_STORE_PASSWORD` 형태로
   주입하거나, 실제 키스토어를 마운트해 TLS를 켠다.
4. GEO AI 글쓰기·인용 추적을 쓰려면 `CMS_AI_*`, `CMS_GEO_*` 환경 변수를
   author/worker 유닛에 추가해야 한다(`docs/operations/geo-guide.md`).
   기본 유닛에는 없어서 해당 기능은 비활성 상태로 뜬다.
5. 최초 관리자 ID를 바꾸려면 author 유닛에
   `Environment=CMS_BOOTSTRAP_ADMIN_USERID=<id>`를 추가한다(기본 `admin`).

## 최초 기동 후 확인 순서

1. `systemctl --user status 'sunset-*'`로 9개 컨테이너가 모두 active인지 확인.
2. `curl -s http://127.0.0.1:8081/actuator/health/liveness`와
   `curl -s http://127.0.0.1:3000/api/health` 응답 확인.
3. 관리자 포털 로그인 → 비밀번호 강제 변경 → 콘텐츠 1건 작성·발행 →
   공개 사이트에서 조회되는지 확인. 여기까지가 설치 완료 기준이다.
4. `CMS_BOOTSTRAP_ADMIN_PASSWORD` 비밀 제거:
   `podman secret rm sunset-bootstrap-admin-password` 후 author 유닛에서
   해당 `Secret=` 줄을 지우고 재시작한다. 줄을 지우지 않고 비밀만 지우면
   기동이 실패한다.
