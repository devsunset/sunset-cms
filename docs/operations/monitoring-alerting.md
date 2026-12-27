# 모니터링과 알림

## 지표와 로그

- 백엔드는 Actuator `health,info,prometheus`를 노출합니다. Prometheus가
  `/actuator/prometheus`를 스크레이프하게 하되, NetworkPolicy로 스크레이프
  주체만 허용하세요. worker도 같은 엔드포인트를 내부 전용으로 노출합니다.
- 로그는 stdout으로 내보내는 것을 기본으로 합니다. Podman은 journald,
  Kubernetes는 클러스터 로그 수집기가 수집합니다. 파일 로그 경로가 필요하면
  `LOG_FILE` 환경 변수로 지정하세요.
- 오류 추적(Sentry 등)은 연동 지점만 준비돼 있습니다. 도입 시 DSN은
  Secret으로 주입하고 개인정보 마스킹 정책을 함께 정하세요.

## 알림 기준 (권고)

| 신호 | 기준 | 조치 |
|------|------|------|
| readiness 실패 지속 | 5분 | Pod/유닛 로그와 DB·Redis·ES 연결 확인 |
| Quartz 잡 실패 | 연속 3회 | worker 로그, 잡별 실패 사유 확인 |
| DB 연결 풀 고갈 | 활성 연결 90% | 느린 쿼리, 풀 크기 점검 |
| ES 클러스터 상태 | yellow 지속/red | 노드·디스크·스냅샷 확인 |
| 디스크 사용률 | 80% | 볼륨 확장, 로그·백업 정리 |

Quartz 잡 실패는 worker 로그에 남습니다. 알림 파이프라인(Alertmanager 등)에서
로그 기반 알림이나 잡 실패 카운터 지표를 연결하세요.
