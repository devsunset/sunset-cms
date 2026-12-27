package com.sunset.cms.author.logs.export.dto.request;

import com.sunset.cms.author.logs.export.model.ExportDownloadMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * InboxExportRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class InboxExportRequest {

    @NotBlank
    @Size(max = 2000)
    private String reason;

    @NotNull
    private ExportDownloadMode mode;

    private Integer page;
    private Integer pageSize;

    /** RECEIVED | SENT */
    private String box;

    /** ALL | UNREAD | READ (수신함에서만 적용) */
    private String readStatus;

    private String templateCode;
    /** 구분(box)에 따라: 수신함=발신자명, 발신함=수신자명 (부분 일치) */
    private String counterpartyName;
    private OffsetDateTime from;
    private OffsetDateTime to;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
