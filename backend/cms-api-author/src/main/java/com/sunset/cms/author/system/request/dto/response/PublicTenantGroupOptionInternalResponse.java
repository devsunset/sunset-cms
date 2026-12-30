package com.sunset.cms.author.system.request.dto.response;



/**
 * PublicTenantGroupOptionInternalResponse 레코드.
 *
 * 매퍼 조회 전용 행이다. API 응답으로는 PublicTenantGroupOptionResponse로 변환해 내보낸다.
 */
public record PublicTenantGroupOptionInternalResponse(
        Long id,
        String code,
        String name) {}
