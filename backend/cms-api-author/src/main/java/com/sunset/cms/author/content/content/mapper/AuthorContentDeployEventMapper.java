package com.sunset.cms.author.content.content.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

/**
 * AuthorContentDeployEventMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */
@Mapper
public interface AuthorContentDeployEventMapper {

    void insert(@Param("aggregateType") String aggregateType,
                @Param("aggregateId") Long aggregateId,
                @Param("eventType") String eventType,
                @Param("payload") Map<String, Object> payload);
}
