package com.sunset.cms.author.system.request.dto.response;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * AccountRequestListItemResponse 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AccountRequestListItemResponse {

    private Long id;
    private String status;
    /** SQL CASE로 계산된 상태 표시명(추후 공통코드 조인 대비). */
    private String statusDisplayLabel;
    private String requestedUserid;
    private String username;
    private String email;
    private String phone;
    private String reason;
    private OffsetDateTime createdAt;
    private OffsetDateTime processedAt;
    private String processedByUserid;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
