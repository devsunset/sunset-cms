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

백업은 복원해 보기 전까지 백업이 아닙니다. 릴리스마다 CI에서 덤프 → 스크래치 DB 복원 → 테이블 수 검증을 수행하고, 운영에서는 분기마다 별도 환경에 복원해 로그인까지 확인하는 훈련을 권고합니다.

## 스크립트 동작

- DB 이름·사용자·컨테이너는 `POSTGRES_DB`/`POSTGRES_USER`/`POSTGRES_CONTAINER`/`MINIO_CONTAINER`로 바꾼다.
- 백업은 `db.dump.sha256` 체크섬을 함께 남기고 덤프 목록 읽기로 무결성을 확인한다. 복원은 체크섬을 먼저 검증한다.
- `BACKUP_KEEP_DAYS`를 설정하면 오래된 `sunset-*` 백업 디렉터리를 자동 정리한다.
- Kubernetes 모드도 백업·복원을 지원한다: `MODE=kubectl NAMESPACE=... PG_POD=... MINIO_POD=...`.
- 복원 객체는 기본으로 백업 시점과 정확히 맞춘다(백업 이후 객체 삭제). 남기려면 `RESTORE_OBJECTS_MODE=merge`.
- Elasticsearch와 Redis는 백업하지 않는다. ES는 복원 후 전체 재색인(`POST /api/admin/site/search/reindex-all`, SUPER_ADMIN)으로 되살리고, Redis 세션·캐시는 비워진 상태로 시작한다(전 사용자 재로그인).
- 복사 중 업로드가 있으면 DB 덤프와 객체 시점이 어긋날 수 있다. 정합성이 중요하면 앱을 멈추거나 업로드가 없는 시간대에 실행한다.

## 백업 파일 취급

- 덤프에는 사용자 해시와 감사 로그가 들어 있다. 백업 디렉터리는 암호화해 보관하고 접근 권한을 제한한다. 저장소에 커밋 금지.
- 무결성은 스크립트가 체크섬과 덤프 목록 읽기로 확인한다.
- 보관 기간은 `BACKUP_KEEP_DAYS`로 자동 정리한다.

## 복원 후 확인

1. author 기동 로그에서 Flyway 검증 통과 확인.
2. 관리자 로그인, 콘텐츠 조회, 자산 다운로드 확인.
3. 검색 재색인 실행 후 공개 검색 확인.
4. 발행 1건으로 배포 파이프라인(worker) 동작 확인.
