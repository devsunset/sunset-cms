package com.sunset.cms.author.logs.export.dto.params;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * ExportDownloadLogParams 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public final class ExportDownloadLogParams {

    private Long id;
    private String exportType;
    private Boolean success;
    private String userId;
    private String downloadMode;
    private String fileFormat;
    private Long rowCountEq;
    private Integer thresholdMin;
    private Integer thresholdMax;
    private String reasonContains;
    private String usernameContains;
    private String roleNameContains;
    private String filterSnapshotContains;
    private OffsetDateTime createdFrom;
    private OffsetDateTime createdTo;
    private String sortBy;
    private String sortDir;
    private int offset;
    private int limit;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}

