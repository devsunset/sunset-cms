# 백업과 복원

## 백업 대상

| 대상 | 방법 | 비고 |
|------|------|------|
| PostgreSQL | `pg_dump -Fc` 또는 관리형 PITR/스냅샷 | 원본 데이터. 최우선 |
| 오브젝트 스토리지 | 버킷 버저닝/복제, 또는 볼륨 복사 | 업로드 자산 |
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
