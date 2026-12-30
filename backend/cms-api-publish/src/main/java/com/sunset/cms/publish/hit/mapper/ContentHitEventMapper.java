package com.sunset.cms.publish.hit.mapper;

import com.sunset.cms.publish.hit.dto.request.ContentHitEventInsertInternalRequest;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ContentHitEventMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentHitEventMapper {

    /** 단건 이벤트 insert + summary upsert를 한 번에 수행한다. */
    int insertOneAndUpsert(@Param("p") ContentHitEventInsertInternalRequest params);
}
