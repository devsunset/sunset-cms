package com.sunset.cms.author.system.user.dto.response;



/**
 * AdminDepartmentOptionInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 AdminDepartmentOptionResponse로 변환해 내보낸다.
 */
public record AdminDepartmentOptionInternalResponse(
        Long id,
        String code,
        String name) {}
