package com.sunset.cms.author.logs.export.dto.request;

import com.sunset.cms.author.logs.export.model.ExportDownloadMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * AuditExportRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AuditExportRequest {

    @NotBlank
    @Size(max = 2000)
    private String reason;

    @NotNull
    private ExportDownloadMode mode;

    private Integer page;
    private Integer pageSize;

    /** 로그 PK 단일 조회(선택). */
    private Long id;
    private String userId;
    private String username;
    /** {@code cms_user.username} 부분 일치 검색. */
    private String cmsUsername;
    private String role;
    private String actionType;
    private String resourceType;
    private Long resourceId;
    /**
     * 접근 로그 전용: LOGIN / LOGOUT / FORCED_LOGIN (목록 GET accessType 과 동일).
     */
    private String accessType;
    private String resourceSlug;
    private String requestUri;
    private String httpMethod;
    private String clientIp;
    private String userAgent;
    private Boolean success;
    private Integer responseStatus;
    private String traceId;
    private String errorCode;
    private String errorMessage;
    private OffsetDateTime from;
    private OffsetDateTime to;

    /** {@code WORK} | {@code ACCESS} | 미설정(전체) */
    private String scope;

    private String sortBy;
    private String sortDir;
}
