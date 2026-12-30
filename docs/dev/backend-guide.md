# SUNSET CMS - 백엔드 개발 가이드

> 현행화 기준: 현재 작업본 코드·의존성 파일. 패키지·계층 규칙의 정본은 `code-guide.md`다.
>
> - Controller Swagger(OpenAPI) 어노테이션은 전 모듈 기준 누락 없이 적용 완료되었습니다.
> - 코드 주석은 클래스 책임 중심으로 전면 보강되어, 신규 참여자가 계층 역할을 빠르게 파악할 수 있습니다.
> - 배포/캐시/검색 운영 절차는 14, 15장의 정책을 최신 기준으로 유지합니다.

## 1. 개발 환경 설정

### 1.1 필수 요구사항

| 항목 | 버전 |
|------|------|
| **Java** | 25 (Toolchain 강제) |
| **Gradle** | 8+ (Wrapper 포함) |
| **PostgreSQL** | 17 (compose/CI 기준) |
| **Redis** | 7.4 (`redis:7-alpine`) |
| **Elasticsearch** | 9.6.0 |

### 1.2 프로젝트 빌드

```bash
# 전체 빌드
cd backend
./gradlew build

# 특정 모듈 빌드
./gradlew :cms-api-author:build
./gradlew :cms-api-publish:build
./gradlew :cms-worker:build

# 테스트 실행
./gradlew test

# 테스트 제외 빌드
./gradlew build -x test
```

### 1.3 로컬 실행

```bash
# Author API 실행
./gradlew :cms-api-author:bootRun

# Publish API 실행
./gradlew :cms-api-publish:bootRun

# Worker 실행
./gradlew :cms-worker:bootRun
```

---

## 2. 모듈 구조 및 의존 관계

```
backend/
├── build.gradle           # 루트 빌드 (공통 의존성, 플러그인)
├── settings.gradle        # 모듈 포함 설정
├── gradle.properties      # Spring Boot 버전 등 프로퍼티
├── cms-common/            # 공유 DTO, 예외, 유틸리티
├── cms-infra/             # 인프라 (보안, DB, 캐시, 감사)
├── cms-api-author/        # 관리자 API
├── cms-api-publish/       # 공개 API
├── cms-api-interface/     # 외부 연동 API
└── cms-worker/            # 백그라운드 작업
```

### 의존 방향

```
cms-api-author ─┐
cms-api-publish ┼─▶ cms-infra ─▶ cms-common
cms-worker ─────▶ cms-common (별도 데몬, cms-infra 미탑재)
cms-api-interface (계약 전용, 현재 엔드포인트 없음)
```

> **규칙:** 상위 모듈은 하위 모듈을 참조할 수 없음. cms-common은 어디에도 의존하지 않음.

---

## 3. 코딩 컨벤션

### 3.1 패키지 구조

패키지는 메뉴별 단수형 한 단어로 통일한다. 정본 규칙은 `code-guide.md` 2장이다.

```
com.sunset.cms.author.<메뉴>[/<하위메뉴>]
├── controller/        # REST 컨트롤러 (매퍼 직접 주입 금지)
├── service/           # 비즈니스 로직·트랜잭션 경계
├── mapper/            # MyBatis 매퍼 인터페이스
└── dto/
    ├── request/       # HTTP 요청(*Request) + 매퍼 입력(*InternalRequest)
    └── response/      # HTTP 응답(*Response) + 매퍼 조회 결과(*InternalResponse, API 노출 금지)
```

dto는 `request`/`response` 두 폴더만 두고, 비어도 `.gitkeep`으로 유지한다. `controller/`는 `*Controller`, `service/`는 `*Service`(지원 클래스는 `service/support/`), `mapper/`는 `*Mapper`만 둔다. 설정 클래스는 `*Configuration`으로 통일한다. 매퍼 XML은 인터페이스 패키지를 미러링한 `resources/mapper/.../mapper/XxxMapper.xml`에 둔다.

공통 코드는 `cms-common`의 `com.sunset.cms.common.*`, 웹·보안 인프라는 `cms-infra`의 `com.sunset.cms.infra.*`, worker는 별도 데몬으로 `com.sunset.cms.worker.*`를 쓴다. 옛 복수형 패키지 트리(`assets`, `logs` 등)와 `dto/row`, `dto/params`, `dto/query`, `dto/entity`는 제거됐다.

### 3.2 네이밍 규칙

| 유형 | 규칙 | 예시 |
|------|------|------|
| 컨트롤러 | `*Controller` | `ContentController` |
| 서비스 | `*Service` | `ContentService` |
| 매퍼 | `*Mapper` | `ContentMapper` |
| 요청 DTO | `*Request` | `ContentCreateRequest` |
| 응답 DTO | `*Response` | `ContentResponse` |
| 설정 | `*Configuration` | `SecurityConfiguration` |
| 필터 | `*Filter` | `XssParameterFilter` |
| 유틸리티 | `*Util` | `AuthUtil` |

### 3.3 DTO와 주입

DTO는 record로 선언하고, InternalResponse→Response 변환은 `Response.from(InternalResponse)`로 통일한다. 주입은 `private final` 필드 + `@RequiredArgsConstructor`만 쓴다.

```java
public record ContentCreateRequest(
        @NotBlank String title,
        String slug,
        Map<String, Object> metadata) {
}
```

---

## 4. API 개발 패턴

### 4.1 표준 응답 형식

모든 API는 `ApiResponse<T>` 엔벨로프를 사용합니다:

```java
public class ApiResponse<T> {
    private boolean success;
    private String code;        // "SUCCESS" 또는 ErrorCode 문자열
    private String message;     // 사용자 대상 메시지
    private T data;
    private LocalDateTime timestamp;
}
```

**페이지네이션 응답:**

```java
public class SearchResultResponse<T> {
    private long total;
    private int page;    // 0-indexed
    private int size;
    private List<T> items;
}
```

### 4.2 컨트롤러 작성

```java
@RestController
@RequestMapping("/api/contents")
@RequiredArgsConstructor
@Slf4j
public class ContentController {

    private final ContentService contentService;

    // 목록 조회 (페이지네이션)
    @GetMapping
    @PreAuthorize("@perm.has('CONTENT', 'READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<ContentResponse>>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword) {

        SearchResultResponse<ContentResponse> result = contentService.search(page, size, keyword);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    // 단건 조회
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('CONTENT', 'READ')")
    public ResponseEntity<ApiResponse<ContentResponse>> get(
            @PathVariable @Positive Long id) {

        ContentResponse content = contentService.findById(id);
        return ResponseEntity.ok(ApiResponse.success(content));
    }

    // 생성
    @PostMapping
    @PreAuthorize("@perm.has('CONTENT', 'CREATE')")
    public ResponseEntity<ApiResponse<ContentResponse>> create(
            @RequestBody @Valid ContentCreateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {

        ContentResponse created = contentService.create(request, principal.getUserId());
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(created));
    }

    // 수정
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('CONTENT', 'UPDATE')")
    public ResponseEntity<ApiResponse<ContentResponse>> update(
            @PathVariable @Positive Long id,
            @RequestBody @Valid ContentUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {

        ContentResponse updated = contentService.update(id, request, principal.getUserId());
        return ResponseEntity.ok(ApiResponse.success(updated));
    }

    // 삭제
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('CONTENT', 'DELETE')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable @Positive Long id,
            @AuthenticationPrincipal UserPrincipal principal) {

        contentService.delete(id, principal.getUserId());
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
```

### 4.3 RBAC 어노테이션

```java
// 메뉴-액션 기반 권한 체크
@PreAuthorize("@perm.has('CONTENT', 'READ')")      // 콘텐츠 읽기
@PreAuthorize("@perm.has('CONTENT', 'CREATE')")     // 콘텐츠 생성
@PreAuthorize("@perm.has('ASSET', 'DELETE')")       // 자산 삭제
@PreAuthorize("@perm.has('USER', 'MANAGE')")        // 사용자 관리

// 역할 계층: SUPER_ADMIN > EDITOR > REVIEWER > AUTHOR > VIEWER
```

---

## 5. 서비스 계층 패턴

### 5.1 기본 서비스 구현

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class ContentService {

    private final ContentMapper contentMapper;
    private final CacheManager cacheManager;
    private final @Lazy ContentService self;  // 셀프 프록시 (캐시 동작 보장)

    // 읽기 전용 트랜잭션
    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> search(int page, int size, String keyword) {
        List<ContentResponse> items = contentMapper.search(keyword, page * size, size);
        long total = contentMapper.countByKeyword(keyword);
        return new SearchResultResponse<>(total, page, size, items);
    }

    // 쓰기 트랜잭션 + 캐시 갱신
    @Transactional
    @CachePut(cacheNames = "content:v4", key = "#result.id")
    public ContentResponse create(ContentCreateRequest req, String authorId) {
        // 유효성 검증
        if (!self.isSlugAvailable(req.getSlug(), null, req.getSiteNodeId())) {
            throw new BusinessException(ErrorCode.DUPLICATE_SLUG);
        }
        // 생성 로직
        contentMapper.insert(req, authorId);
        return contentMapper.findById(req.getId());
    }

    // 슬러그 중복 체크
    @Transactional(readOnly = true)
    public boolean isSlugAvailable(String slug, Long excludeId, Long siteNodeId) {
        return contentMapper.countBySlug(slug, excludeId, siteNodeId) == 0;
    }
}
```

### 5.2 예외 처리

```java
// ErrorCode 열거형 기반 비즈니스 예외
public class BusinessException extends RuntimeException {
    private final ErrorCode errorCode;

    public BusinessException(ErrorCode errorCode) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
    }
}

// 사용 예시
throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
throw new BusinessException(ErrorCode.DUPLICATE_SLUG);
throw new BusinessException(ErrorCode.UNAUTHORIZED_ACCESS);
```

### 5.3 캐싱 전략

```java
// 캐시 읽기
@Cacheable(cacheNames = "content:v4", key = "#id")
public ContentResponse findById(Long id) { ... }

// 캐시 갱신
@CachePut(cacheNames = "content:v4", key = "#result.id")
public ContentResponse update(Long id, ContentUpdateRequest req) { ... }

// 캐시 삭제
@CacheEvict(cacheNames = "content:v4", key = "#id")
public void delete(Long id) { ... }
```

> **주의:** `@Cacheable`이 적용된 메서드를 같은 클래스 내에서 호출하면 프록시를 거치지 않아 캐시가 동작하지 않습니다. `@Lazy` 셀프 주입을 사용하여 해결합니다.

---

## 6. MyBatis 데이터 접근

### 6.1 매퍼 인터페이스

```java
@Mapper
public interface ContentMapper {

    List<ContentResponse> search(
        @Param("keyword") String keyword,
        @Param("offset") int offset,
        @Param("limit") int limit
    );

    long countByKeyword(@Param("keyword") String keyword);

    ContentResponse findById(@Param("id") Long id);

    void insert(ContentCreateRequest request, @Param("authorId") String authorId);

    void update(@Param("id") Long id, ContentUpdateRequest request);

    void deleteById(@Param("id") Long id);

    int countBySlug(
        @Param("slug") String slug,
        @Param("excludeId") Long excludeId,
        @Param("siteNodeId") Long siteNodeId
    );
}
```

### 6.2 MyBatis XML 매핑

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
    "http://mybatis.org/dtd/mybatis-3-mapper.dtd">

<mapper namespace="com.sunset.cms.author.content.content.mapper.ContentMapper">

    <select id="search" resultType="com.sunset.cms.common.dto.response.ContentInternalResponse">
        SELECT id, title, slug, status, created_at, updated_at
        FROM cms_content
        <where>
            <if test="keyword != null and keyword != ''">
                AND (title ILIKE '%' || #{keyword} || '%'
                     OR slug ILIKE '%' || #{keyword} || '%')
            </if>
        </where>
        ORDER BY created_at DESC
        LIMIT #{limit} OFFSET #{offset}
    </select>

    <insert id="insert" useGeneratedKeys="true" keyProperty="id">
        INSERT INTO cms_content (title, slug, metadata, author_id, created_at)
        VALUES (#{title}, #{slug}, #{metadata, typeHandler=com.sunset.cms.infra.mybatis.JsonbTypeHandler},
                #{authorId}, NOW())
    </insert>
</mapper>
```

### 6.3 커스텀 TypeHandler

| TypeHandler | 용도 |
|-------------|------|
| `JsonbTypeHandler` | `Map<String, Object>` ↔ PostgreSQL JSONB |
| `TextArrayTypeHandler` | `String[]` ↔ PostgreSQL text[] |
| `TextStringListTypeHandler` | `List<String>` ↔ PostgreSQL text[] |

---

## 7. 보안 설정

### 7.1 Spring Security 설정 개요

```java
@Configuration
@EnableMethodSecurity
public class SecurityConfiguration {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)  // BFF 아키텍처이므로 비활성화
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/login", "/api/auth/logout").permitAll()
                .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                .requestMatchers("/api/**").authenticated()
            )
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
            );

        // 보안 필터 순서대로 등록
        http.addFilterBefore(crlfFilter, UsernamePasswordAuthenticationFilter.class);
        http.addFilterBefore(xssFilter, UsernamePasswordAuthenticationFilter.class);
        http.addFilterBefore(sqlInjectionFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
```

### 7.2 비밀번호 보안

```java
// PepperedPasswordEncoder: BCrypt + 서버 Pepper
public class PepperedPasswordEncoder implements PasswordEncoder {
    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();
    private final String pepper;  // 환경 변수에서 주입

    @Override
    public String encode(CharSequence rawPassword) {
        return bcrypt.encode(rawPassword + pepper);
    }

    @Override
    public boolean matches(CharSequence rawPassword, String encodedPassword) {
        return bcrypt.matches(rawPassword + pepper, encodedPassword);
    }
}
```

### 7.3 비밀값 환경 변수 주입

```yaml
# application.yml에서 비밀 값 암호화
spring:
  datasource:
    password: ${SPRING_DATASOURCE_PASSWORD}

# 복호화 키는 환경 변수로 전달
# 변수 목록: docs/operations/environment-variables.md
```

### 7.4 감사 로깅

```java
// 감사 로깅 자동 적용 (MyBatis 인터셉터)
// @NoAudit 어노테이션으로 특정 API 감사 제외 가능

@NoAudit  // 감사 로그 제외
@GetMapping("/health")
public ResponseEntity<String> health() { ... }
```

---

## 8. Worker 모듈 개발

### 8.1 Quartz Job 작성

```java
@Slf4j
@Component
@DisallowConcurrentExecution  // 동시 실행 방지
public class ContentDeployDaemon extends QuartzJobBean {

    private final ContentDeployProcessor processor;

    @Override
    protected void executeInternal(JobExecutionContext context) {
        try {
            // 1단계: 예약된 리비전 플러시
            processor.flushScheduledRevisions();

            // 2단계: 승인된 배포 요청 처리
            processor.processApprovedRequests();

            // 3단계: 배포 이벤트 큐 소비
            processor.consumeDeployQueue();
        } catch (Exception e) {
            log.error("Content deploy failed", e);
        }
    }
}
```

### 8.2 Redis Streams 컨슈머

```java
// 콘텐츠 히트 수집 프로세서
@Service
@Slf4j
public class ContentHitProcessor {

    // Redis Streams Consumer Group으로 히트 이벤트 소비
    // 배치 단위로 cms_content_hit 테이블에 upsert
    // Prometheus 메트릭 export (플러시 시간, 스트림 지연)

    public void flush() {
        List<HitEvent> events = readFromStream(batchSize);
        Map<HitKey, Long> aggregated = aggregate(events);
        contentHitFlushMapper.upsertBatch(aggregated);
        acknowledgeMessages(events);
    }
}
```

### 8.3 메일 발송

```java
// 개발 환경: LoggingOutboundEmailAdapter (로그로 출력)
// 운영 환경: SmtpOutboundEmailAdapter (실제 SMTP)

public interface OutboundEmailPort {
    void send(String to, String subject, String body);
}
```

---

## 9. 엑셀 내보내기

```java
// Apache POI를 사용한 XLSX 내보내기 패턴
@GetMapping("/export")
@PreAuthorize("@perm.has('AUDIT', 'EXPORT')")
public void exportAuditLogs(
        HttpServletResponse response,
        @RequestParam Map<String, String> filters) {

    response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    response.setHeader("Content-Disposition", "attachment; filename=audit-logs.xlsx");

    // ExportService에서 POI Workbook 생성 후 OutputStream으로 출력
    exportService.exportAuditLogs(response.getOutputStream(), filters);
}
```

---

## 10. 설정 파일 구조

### 10.1 application.yml 주요 설정

```yaml
spring:
  application:
    name: cms-author
  datasource:
    url: jdbc:postgresql://localhost:5432/sunset_cms
    username: cms_user
    password: ${SPRING_DATASOURCE_PASSWORD}
  session:
    store-type: redis  # 또는 jdbc
  data:
    redis:
      host: localhost
      port: 6379

# CMS 커스텀 설정
cms:
  auth:
    max-failed-password-attempts-before-lock: 5
  security:
    storage-content-path: /api/storage/content
    allow-public-content-read: false
    swagger-enabled: true
  redis:
    enabled: true
  audit:
    enabled: true

# 캐시 TTL
cache:
  content-ttl-minutes: 10

# CORS
cors:
  allowed-origins: "*"

# Elasticsearch
elasticsearch:
  host: localhost
  port: 9200
  scheme: http
```

### 10.2 프로파일별 설정

```
src/main/resources/
├── application.yml          # 공통 설정
└── config/
    ├── application-local.yml    # 로컬 개발
    ├── application-dev.yml      # 개발 서버
    ├── application-staging.yml  # 스테이징
    └── application-prod.yml     # 운영
```

---

## 11. API 문서 (Swagger)

- **URL:** Author `http://localhost:8081/swagger-ui/index.html`, Publish `http://localhost:8082/swagger-ui/index.html`
- **활성화:** `cms.security.swagger-enabled: true`
- **설정:** `OpenApiConfiguration` 클래스에서 SpringDoc OpenAPI 3.0 설정
- **운영 환경에서는 비활성화 권장**

---

## 12. 테스트

### 12.1 테스트 프레임워크

```java
@SpringBootTest
@Transactional  // 테스트 후 자동 롤백
class ContentServiceTest {

    @Autowired
    private ContentService contentService;

    @Test
    void shouldCreateContent() {
        ContentCreateRequest req = ContentCreateRequest.builder()
            .title("테스트 콘텐츠")
            .slug("test-content")
            .build();

        ContentResponse result = contentService.create(req, "test-user");

        assertThat(result.getTitle()).isEqualTo("테스트 콘텐츠");
    }
}
```

### 12.2 보안 테스트

```java
@WebMvcTest(ContentController.class)
@WithMockUser(roles = "EDITOR")
class ContentControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void shouldReturnForbiddenForViewer() throws Exception {
        mockMvc.perform(post("/api/contents")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"test\"}"))
            .andExpect(status().isForbidden());
    }
}
```

---

## 13. 개발 시 주의사항

### 체크리스트

- [ ] 모든 API는 `@PreAuthorize`로 권한 체크
- [ ] 쓰기 작업은 `@Transactional`, 읽기는 `@Transactional(readOnly = true)`
- [ ] 비즈니스 예외는 `BusinessException(ErrorCode.XXX)`으로 통일
- [ ] 캐시 사용 시 셀프 프록시(`@Lazy` self 주입) 패턴 적용
- [ ] JSONB 컬럼 매핑 시 `JsonbTypeHandler` 사용
- [ ] 민감 데이터는 환경 변수/Secret으로 주입 (설정 파일·코드에 평문 금지)
- [ ] 감사 불필요한 API는 `@NoAudit` 표기
- [ ] 페이지네이션은 0-indexed page 사용
- [ ] 입력 검증은 `@Valid` + Bean Validation 활용
- [ ] XSS, SQL Injection 방어 필터가 적용되지만 추가 이스케이핑도 고려

---

## 14. 공개 콘텐츠 캐시 구현 가이드 (2026-04 반영)

### 14.1 Publish API 캐시 전략

- 구현 위치: `backend/cms-api-publish/.../PublishService`
- 방식: Redis cache-aside (`StringRedisTemplate` 기반)
- 키
  - `cms:pub:content:slug:{slug}`
  - `cms:pub:content:path:{normalizedPath}`
  - `cms:pub:list:pathPrefix:{...}`
  - `cms:pub:modules:top:DEFAULT`
- TTL
  - 상세/resolve: `cache.content-ttl-minutes`
  - 목록: 300초
  - 모듈: 180초

### 14.2 Worker 무효화 규칙

- 구현 위치: `backend/cms-worker/.../ContentDeployProcessor`
- 이벤트 처리 시 `cms:pub:*` 키 패턴 삭제
- 검색 색인 처리(ES)와 캐시 무효화를 동일 이벤트 사이클에서 수행

### 14.3 관리자 수동 무효화 API

- 컨트롤러: `backend/cms-api-author/.../PublishCacheAdminController`
- 서비스: `backend/cms-api-author/.../PublishCacheAdminService`
- 엔드포인트
  - `GET /api/admin/cache/publish/status` (Redis 활성 상태)
  - `POST /api/admin/site/cache/publish/flush` (scope별 무효화)
- 권한: 상태·이력 조회는 `SITE_CACHE:READ`, flush는 `SITE_CACHE:UPDATE`

### 14.4 분산 환경(다중 인스턴스) 고려사항

- flush rate-limit은 Redis 키(`setIfAbsent + TTL`)로 전역 제한
- Redis가 없으면 로컬 fallback 제한(`AtomicLong`)만 적용
- 운영 권장
  - Redis 장애 시에도 Publish는 DB fallback으로 응답 유지
  - worker 이벤트 무효화 + TTL 이중 안전장치 유지

---

## 15. 검색 인덱스 재색인/정확도 개선 가이드 (2026-04 반영)

### 15.1 전체 재색인 운영 API

- 컨트롤러: `backend/cms-api-publish/.../search/controller/SearchAdminController`
- 서비스: `backend/cms-api-publish/.../search/service/PublishSearchReindexService`
- 엔드포인트:
  - `POST /api/admin/site/search/reindex-all?recreateIndex=true|false`
- 권한:
  - `@PreAuthorize("hasRole('SUPER_ADMIN')")`
- 응답:
  - `totalPublished`, `indexedCount`, `failedCount`, `batchSize`, `recreatedIndex`, `elapsedMs`

### 15.2 검색 인덱싱 필드 확장

- 위치:
  - `backend/cms-infra/.../ElasticsearchIndexService`
  - `backend/cms-worker/.../ContentElasticsearchIndexService`
- 추가 필드: `contentText`
- 동작:
  - `metadata`에서 본문성 텍스트를 재귀 추출
  - HTML 태그 제거 및 공백 정규화
  - 길이 제한 후 색인

### 15.3 검색 쿼리 정책

- 검색 필드/가중치:
  - `title^3`, `contentText^2`, `body`, `slug`
- 필수 필터:
  - `status = PUBLISHED`
- 효과:
  - 미발행/아카이브 콘텐츠 노출 방지
  - 실제 본문 텍스트 기반 검색 적중률 개선

---

## 16. 도메인별 구현 위치 가이드 (빠른 탐색용)

대규모 코드베이스에서 "어디를 열어야 하는지"를 줄이기 위한 탐색 기준입니다.

| 도메인 | Controller | Service | Mapper/XML |
|--------|------------|---------|------------|
| 콘텐츠/리비전/배포 | `cms-api-author/.../content/**` | `.../service/**` | `resources/mapper/**` |
| 자산(DAM) | `cms-api-author/.../asset/**` | `.../asset/service/**` | `.../asset/mapper/**` |
| 사이트 운영(캐시/검색/SEO) | `cms-api-author/.../site/**` + `cms-api-publish/.../search/**` | 각 운영 서비스 | 운영 매퍼/인덱스 서비스 |
| 시스템(RBAC/코드/계정) | `cms-api-author/.../system/**` | 시스템 서비스 | 시스템 매퍼 |
| 공개 조회 | `cms-api-publish/.../content/**` | publish service | publish mapper |

추천 탐색 순서:

1. Controller에서 엔드포인트·권한 확인
2. Service에서 트랜잭션/캐시/예외 흐름 확인
3. Mapper/XML에서 실제 SQL·resultMap 확인

---

## 17. API 변경 시 실무 체크리스트 (상세)

### 17.1 컨트롤러 단계

- OpenAPI 어노테이션(`@Operation`, `@ApiResponses`) 최신화
- 권한 어노테이션(`@PreAuthorize`) 누락 여부 확인
- Request DTO Bean Validation(`@NotBlank`, `@Positive`) 적용

### 17.2 서비스 단계

- readOnly/쓰기 트랜잭션 분리
- 외부 의존(스토리지/ES/메일) 실패 시 재시도·롤백 경계 정의
- `BusinessException(ErrorCode, cause)`로 예외 의미 유지

### 17.3 매퍼 단계

- XML 특수문자(CDATA/escape) 적용
- record 매핑 시 `<constructor>` 타입 정합성 확인
- COUNT/집계 컬럼 타입(Long/long) 일치

### 17.4 반영 후 검증

- `./gradlew :cms-common:compileJava :cms-api-author:compileJava :cms-api-publish:compileJava`
- Swagger UI에서 요청/응답 확인
- Author BFF 경유 호출까지 포함한 수동 시나리오 1회 이상 확인

---

## 18. 운영 장애 대응 가이드 (백엔드 관점)

### 18.1 "배포는 됐는데 Publish에 반영이 느림"

- `cms-worker`의 `processing/deploy` 소비 로그 확인
- Redis 캐시 키(`cms:pub:*`) 무효화 여부 확인
- 필요 시 관리자 캐시 flush 후, 검색 결과 이슈면 reindex-all 수행

### 18.2 "자산 URL은 맞는데 400/404 발생"

- `storageUuid/resource` 파라미터 정규화 로직 확인
- 인코딩(특히 공백/한글) 이중 인코딩 여부 확인
- sanitize 정책(파일명 허용문자)과 실제 파일명 비교

### 18.3 "권한은 있는데 403 발생"

- 세션 principal의 role/perm 로딩 상태 확인
- 메뉴 권한과 API 권한이 분리되어 있는지 확인
- RoleHierarchy 반영 여부 및 캐시된 세션 권한 갱신 여부 확인
