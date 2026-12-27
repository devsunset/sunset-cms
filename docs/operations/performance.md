# 성능 측정과 캐시 정책

측정 없이 최적화를 주장하지 않습니다. 아래 지점에서 먼저 측정하세요.

## 측정 지점

- 백엔드: Actuator Prometheus 지표(HTTP 지연, JVM, DB 풀), SQL 로그의 느린 쿼리
- 프론트: 빌드 산출물 번들 크기(`next build` 출력), standalone 이미지 크기
- 검색: Elasticsearch slow log와 색인 지연
- 캐시: Redis 적중률, publish 캐시 무효화 경로

## 현재 정책

- 프론트는 standalone 출력으로 런타임 이미지를 최소화합니다.
- 백엔드 JVM은 컨테이너 메모리 비율(`MaxRAMPercentage=75`)로 힙을 잡습니다.
- publish 계열만 HPA로 확장하고, DB/ES 부하가 상한임을 전제합니다.
- 정적 자산은 오브젝트 스토리지와 CDN 캐시를 전제로 합니다. HTML 응답
  캐시 정책은 콘텐츠 발행 시 무효화 경로와 함께 조정하세요.

## 병목 수정 기록

- (아직 없음. 측정 결과와 함께 이 절에 기록합니다.)
