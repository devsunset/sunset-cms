package com.sunset.cms.author.content.type.mapper;

import com.sunset.cms.author.content.type.dto.response.ContentTypesSummaryInternalResponse;

import com.sunset.cms.author.content.type.dto.request.ContentTypesBlockWriteRequest;
import com.sunset.cms.author.content.type.dto.response.ContentTypesBlockInternalResponse;
import com.sunset.cms.author.content.type.dto.response.ContentTypesInternalResponse;
import com.sunset.cms.author.content.type.dto.response.ContentTypesSummaryResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;
/**
 * ContentTypesMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentTypesMapper {

    String selectStatusById(@Param("id") Long id);

    String selectCodeById(@Param("id") Long id);

    List<ContentTypesSummaryInternalResponse> selectAllSummaries(
            @Param("activeOnly") boolean activeOnly,
            @Param("q") String q,
            @Param("status") String status,
            @Param("sort") String sort);

    ContentTypesInternalResponse selectMasterById(@Param("id") Long id);

    List<ContentTypesBlockInternalResponse> selectBlocksByContentTypeId(@Param("contentTypeId") Long contentTypeId);

    void insertType(
            @Param("code") String code,
            @Param("name") String name,
            @Param("description") String description,
            @Param("status") String status,
            @Param("userId") String userId,
            @Param("idHolder") Map<String, Object> idHolder);

    void updateType(
            @Param("id") Long id,
            @Param("name") String name,
            @Param("description") String description,
            @Param("status") String status,
            @Param("userId") String userId);

    void updateCode(@Param("id") Long id, @Param("code") String code);

    void deleteBlocksByContentTypeId(@Param("contentTypeId") Long contentTypeId);

    void insertBlocks(
            @Param("contentTypeId") Long contentTypeId,
            @Param("blocks") List<ContentTypesBlockWriteRequest> blocks);

    /** {@code status = 'DRAFT'} 인 행만 삭제. 영향 행 수 반환(0이면 삭제 안 됨). */
    int deleteByIdIfDraft(@Param("id") Long id);
}
