package com.sunset.cms.author.system.user.dto.params;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * CmsUserParams 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public final class CmsUserParams {

    /** Exact match on {@code cms_user.userid} */
    private String userIdExact;
    private String userIdContains;
    private String emailContains;
    private String accountStatus;
    private String roleNameContains;
    private String usernameContains;
    private Long departmentId;
    private String phoneContains;
    private OffsetDateTime createdFrom;
    private OffsetDateTime createdTo;
    private OffsetDateTime lastLoginFrom;
    private OffsetDateTime lastLoginTo;
    /** 검색 기간 시작(포함). 계정 유효 구간 [valid_from, valid_until] 과 겹침 필터에 사용. */
    private OffsetDateTime validPeriodFrom;
    /** 검색 기간 끝(포함). */
    private OffsetDateTime validPeriodTo;
    private String sortBy;
    private String sortDir;
    private int offset;
    private int limit;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}

