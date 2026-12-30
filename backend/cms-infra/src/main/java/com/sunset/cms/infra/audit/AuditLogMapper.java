package com.sunset.cms.infra.audit;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * AuditLogMapper 인터페이스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
@Mapper
public interface AuditLogMapper {

    void insert(AuditLog log);

    List<AuditLog> selectList(AuditLogInternalRequest query);

    long countByFilter(AuditLogInternalRequest query);

    AuditLog selectById(@Param("id") Long id);
}

