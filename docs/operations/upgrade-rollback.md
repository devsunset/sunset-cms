# 업그레이드와 롤백

## 원칙

- 이미지 태그는 제품 버전으로 고정합니다. `latest` 배포 금지.
- DB 마이그레이션(Flyway)은 하위 호환을 유지합니다. 컬럼 삭제 같은 파괴적 변경은 두 릴리스에 나눠 적용합니다.
- 업그레이드 전 백업을 먼저 수행합니다(`backup-restore.md`).

## 순서

1. 릴리스 노트에서 마이그레이션 호환성과 설정 변경을 확인합니다.
2. 백업합니다.
3. 새 이미지를 배포합니다. Kubernetes는 Helm 훅 Job이 마이그레이션을 먼저 적용하고, Podman 단일 서버는 author 재시작 시 Flyway가 적용합니다.
4. 헬스체크와 핵심 흐름(로그인, 콘텐츠 조회, 발행)을 확인합니다.

## 롤백

- Kubernetes: `helm rollback <릴리스> <이전 리비전>`
- Podman: 유닛 이미지 태그를 이전 버전으로 되돌리고 재시작
- 마이그레이션이 하위 호환이면 코드만 되돌리면 됩니다. 호환이 깨진 릴리스는 백업 복원이 롤백 경로이며 릴리스 노트에 명시됩니다.

## 배포 형태별 명령

### Kubernetes (Helm)

```bash
# 1) 백업 (backup-restore.md) 후 이미지 태그를 새 버전으로 바꾼 values로 업그레이드
helm upgrade sunset deploy/helm/sunset-cms -n sunset-customer1 -f customer1-values.yaml
kubectl -n sunset-customer1 rollout status deploy/sunset-sunset-cms-api-author
helm history sunset -n sunset-customer1
# 롤백 (DB 마이그레이션은 되돌아가지 않는다)
helm rollback sunset <이전 리비전> -n sunset-customer1
```

### 단일 서버 (Quadlet)

```bash
# 1) 백업 후 새 버전 이미지 빌드 (docs/install/single-server-podman.md의 빌드 명령에 버전 태그 사용)
# 2) ~/.config/containers/systemd/sunset-*.container의 Image 태그를 새 버전으로 교체
systemctl --user daemon-reload
systemctl --user restart sunset-api-author
curl -s http://127.0.0.1:8081/actuator/health/liveness   # 마이그레이션 완료 확인 후 나머지 재시작
systemctl --user restart sunset-api-publish sunset-worker sunset-fe-author sunset-fe-publish sunset-publish-proxy
# 롤백은 Image 태그를 이전 버전으로 되돌리고 같은 순서로 재시작
```

author를 먼저 재시작해 Flyway 마이그레이션을 적용한 뒤 publish/worker를 올리는 순서를 지킨다. publish는 스키마 검증(validate) 전용이라 마이그레이션 전에 뜨면 기동이 실패한다.

### 로컬 Compose (모듈별 반영)

로컬 개발 스택에서는 전체를 내리지 않고 모듈별로 반영합니다.
데이터와 비밀값은 유지됩니다.

```bash
git pull
./run_deploy/deploy-module.sh changed   # 변경 파일로 모듈 자동 판정
./run_deploy/deploy-module.sh nginx     # nginx 설정만 무중단 reload
```

Windows는 `run_deploy\deploy-module.bat changed` 처럼 실행합니다.
모듈·옵션 전체 목록과 동작 원칙은
[개발 환경 설치](../install/development-podman.md)의
"모듈별 반영" 절을 봅니다. 운영 환경(Kubernetes·Quadlet) 업그레이드는
위 배포 형태별 명령을 따릅니다.

## 업그레이드 전 체크리스트

- [ ] 릴리스 노트에서 마이그레이션 호환성, 환경 변수 추가/변경, 이미지 태그를 확인했다.
- [ ] 백업을 수행하고 `pg_restore --list`로 덤프가 읽히는지 확인했다.
- [ ] 현재 버전 이미지 태그와 values/유닛 사본을 보관했다(롤백용).
- [ ] 업그레이드 후 확인할 핵심 흐름(로그인, 콘텐츠 조회, 발행, 검색)을 정했다.
- [ ] 하위 호환이 깨지는 릴리스라면 점검 시간과 복원 절차를 공지했다.
