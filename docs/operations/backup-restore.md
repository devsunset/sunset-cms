# 백업과 복원

## 백업 대상

| 대상 | 방법 | 비고 |
|------|------|------|
| PostgreSQL | `pg_dump -Fc` 또는 관리형 PITR/스냅샷 | 원본 데이터. 최우선 |
| 오브젝트 스토리지 (Silo/S3) | 버킷 버저닝/복제, 또는 볼륨 복사 | 업로드 자산 |
| Elasticsearch | 스냅샷 저장소(S3) | 파생 데이터. 재색인으로도 복구 가능 |
| Redis | AOF | 세션 저장 시에만. 캐시 전용이면 제외 가능 |

## Podman 단일 서버

```bash
deploy/scripts/backup.sh                 # ./backups/sunset-YYYYMMDD-HHMMSS/
BACKUP_DIR=/mnt/backup deploy/scripts/backup.sh
```

복원(앱 중지 후 실행):

```bash
systemctl --user stop sunset-api-author sunset-api-publish sunset-worker
deploy/scripts/restore.sh backups/sunset-YYYYMMDD-HHMMSS
systemctl --user start sunset-api-author sunset-api-publish sunset-worker
```

## Kubernetes / 관리형

- 관리형 PostgreSQL은 제공자 자동 백업과 PITR을 켜고 보관 기간을 정하세요.
- 오브젝트 스토리지는 버킷 버저닝과 교차 리전 복제를 권고합니다.
- 자체 운영 DB는 `MODE=kubectl NAMESPACE=... RELEASE=... PG_POD=... deploy/scripts/backup.sh`.

## 복원 훈련

백업은 복원해 보기 전까지 백업이 아닙니다. 릴리스마다 CI에서
덤프 → 스크래치 DB 복원 → 테이블 수 검증을 수행하고, 운영에서는 분기마다
별도 환경에 복원해 로그인까지 확인하는 훈련을 권고합니다.

## 현재 스크립트의 한계 (알고 쓸 것)

`deploy/scripts/backup.sh`와 `restore.sh`는 최소 구현이다. 아래를
이해하고 운영 절차로 보완해야 한다.

- Podman 모드는 실행 중인 `sunset-minio`(Silo) 컨테이너의 `/data`를
  그대로 복사한다. 복사 중 업로드가 있으면 DB 덤프와 객체 시점이
  어긋날 수 있다. 정합성이 중요하면 앱을 멈추거나 업로드가 없는
  시간대에 실행한다.
- Elasticsearch와 Redis는 백업하지 않는다. ES는 복원 후 전체 재색인
  (`POST /api/admin/site/search/reindex-all`, SUPER_ADMIN)으로 되살리고,
  Redis 세션·캐시는 복원 후 비워진 상태로 시작한다(전 사용자 재로그인).
- 복원(`restore.sh`)은 Podman 모드 전용이다. Kubernetes/관리형 환경의
  복원 스크립트는 없으므로 제공자 스냅샷·PITR 절차를 따로 문서화해야 한다.
- `backup.sh`의 kubectl 모드는 DB 덤프만 만들고 오브젝트 스토리지는
  백업하지 않는다. 버킷 버저닝/복제를 반드시 병행한다.
- 복원의 객체 복사는 덮어쓰기 병합이라, 백업 이후에 생긴 객체가
  지워지지 않는다. 완전한 시점 복원이 필요하면 볼륨을 비우고 복원한다.
- DB 이름은 `sunset-cms`로 고정돼 있다. 다른 이름으로 설치했다면
  스크립트를 수정해야 한다. DB 사용자는 `POSTGRES_USER`로 바꿀 수 있다.

## 백업 파일 취급

- 덤프에는 사용자 해시와 감사 로그가 들어 있다. 백업 디렉터리는
  암호화해 보관하고 접근 권한을 제한한다. 저장소에 커밋 금지.
- 백업 직후 무결성을 확인한다: `pg_restore --list <db.dump> | head`로
  목록이 읽히는지, 파일 크기가 평소와 비슷한지 본다.
  `sha256sum db.dump > db.dump.sha256`를 함께 남기면 복원 전 검증이 된다.
- 보관 기간과 세대 수(예: 일 7세대, 주 4세대)를 정하고 오래된 백업을
  지우는 절차를 운영 일정에 넣는다. 스크립트는 자동 삭제를 하지 않는다.

## 복원 후 확인

1. author 기동 로그에서 Flyway 검증 통과 확인.
2. 관리자 로그인, 콘텐츠 조회, 자산 다운로드 확인.
3. 검색 재색인 실행 후 공개 검색 확인.
4. 발행 1건으로 배포 파이프라인(worker) 동작 확인.
