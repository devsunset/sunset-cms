package com.sunset.cms.author.logs.export.dto.response;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * ExportDownloadLogItemResponse 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class ExportDownloadLogItemResponse {

    private Long id;
    private String exportType;
    private String downloadMode;
    private String reason;
    private String fileFormat;
    private long rowCount;
    private Integer thresholdUsed;
    private String filterSnapshotJson;
    private Integer pageIndex;
    private Integer pageSize;
    private String userId;
    private String username;
    private String roleName;
    /** SQL CASE로 계산된 표시명(추후 공통코드 조인 대비). */
    private String exportTypeLabel;
    private String downloadModeLabel;
    private String fileFormatLabel;
    private String roleDisplayLabel;
    private String clientIp;
    private String userAgent;
    private OffsetDateTime createdAt;
    private Long durationMs;
    private boolean success;
    private String errorMessage;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
