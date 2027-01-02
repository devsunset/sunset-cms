# PostgreSQL 이중화(복제·자동 전환)

기본 설치는 단일 DB입니다. PostgreSQL 이중화는 설치 옵션(`CMS_DB_HA_ENABLED`, 기본 꺼짐)으로 고르는 선택 구성이며, 대용량 사이트에서 켭니다.

## 구성

```text
앱(author/publish/worker) -> db-proxy(HAProxy) -> postgres(주)
                                                -> postgres-replica(복제본, 핫 스탠바이)
db-failover: 주 DB 장애 감지 시 복제본 자동 승격
```

- 복제는 스트리밍 복제(비동기)입니다. 전환 시점에 복제되지 않은 마지막
  트랜잭션은 유실될 수 있습니다.
- HAProxy의 `pgsql-check`는 PostgreSQL 접속 가능 여부만 확인합니다.
  서버가 스탠바이(읽기 전용)인지, 쓰기가 가능한지는 확인하지 않습니다.
  라우팅은 `balance first` + 복제본 `backup` 순서와 `fall` 임계로만
  결정되며, `fall` 임계는 복제본 승격 판단보다 뒤로 맞춰져 있어 전환
  시점에는 승격이 끝나 있는 것을 전제합니다. 승격 전에 복제본으로
  넘어가면 쓰기는 실패합니다.
- 앱은 `db-proxy`를 바라보므로 전환 시 앱 설정 변경이 필요 없습니다.

## 켜는 방법

```bash
# 전체 설치(Y)와 함께
./install.sh --db-ha
install.bat -DbHa

# 수동 compose
podman compose -f deploy/compose/compose.yaml \
  -f deploy/compose/compose.ha.yaml \
  --env-file deploy/compose/.env up -d
```

기존 단일 DB 볼륨에 HA를 켜는 경우(N 유지 배포 + --db-ha/-DbHa),
install이 앱 기동 전에 주 DB만 먼저 올려 pg_hba 복제 규칙을 적용하고
wal_level·복제 슬롯 설정을 검증합니다. 검증에 실패하면 앱을 기동하지
않고 중단합니다. 완료 조건에는 복제본이 스탠바이로 스트리밍 중인지
확인하는 단계가 포함됩니다. 수동 compose로 켤 때는 복제 규칙을 직접
추가해야 합니다. 전환 전 백업을 먼저 뜨세요. install을 Y로 실행하면
데이터를 모두 지우므로 운영 전환에 쓰지 마세요.

Kubernetes에서는 Helm 값 `postgresql.ha.enabled=true`로 주/복제본
StatefulSet과 db-proxy를 배포하고, `config.datasourceUrl`을
`jdbc:postgresql://<release>-sunset-cms-db-proxy:5432/sunset-cms`로 맞춥니다.
맞추지 않으면 차트가 렌더 단계에서 거부합니다. HA 첫 설치에서는 DB가
일반 리소스로 먼저 생겨야 하므로 마이그레이션 Job이 post-install 훅으로
실행됩니다(업그레이드 때는 pre-upgrade).
주/복제본이 같은 노드에 뜨지 않도록 anti-affinity를 검토하세요.

## 상태 확인과 수동 전환

```bash
scripts/db-failover.sh status    # 주/복제본 역할과 복제 지연
scripts/db-failover.sh promote   # 복제본 수동 승격(주 DB가 살아 있으면 중단)
scripts/db-failover.sh promote --force  # 생존 확인 생략(스플릿브레인 위험 감수 시만)
```

자동 전환은 주 DB가 연속 3회(기본 5초 간격) 응답하지 않으면 복제본을
승격합니다. `CMS_DB_FAILOVER_THRESHOLD`, `CMS_DB_FAILOVER_INTERVAL_SECONDS`로
조정할 수 있습니다.

## 전환 후 복구

1. 승격된 복제본이 새 주 DB입니다. 앱은 db-proxy를 통해 자동으로 연결됩니다.
2. 옛 주 DB는 그대로 다시 붙이면 안 됩니다. 양쪽이 주가 되는
   스플릿브레인이 생길 수 있습니다.
3. 옛 주 DB를 복제본으로 되돌리려면 `pg_rewind`로 되감거나,
   볼륨을 비우고 새 주 DB에서 베이스 백업을 다시 받아 복제를 시작합니다.
4. 복제 지연이 0에 가까운지 `scripts/db-failover.sh status`로 확인합니다.

## 한계

- 한 호스트 안의 이중화는 호스트 장애를 막지 못합니다. 진짜 고가용성은
  서로 다른 호스트/가용영역 배치와 백업·복원 드릴이 함께 필요합니다.
- 네트워크 분할 시 스플릿브레인을 완전히 막는 합의(consensus)는 없습니다.
  대규모 운영에서는 Patroni 같은 전용 HA 도구나 관리형 DB를 검토하세요.
- 이 구성은 정적 검증(compose/Helm 렌더링, 스크립트 문법)까지 확인됐으며,
  실제 클러스터 장애 주입 검증은 고객 환경에서 수행해야 합니다.
