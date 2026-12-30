package com.sunset.cms.author.site.tag.mapper;

import com.sunset.cms.author.site.tag.dto.request.TagUpsertRequest;
import com.sunset.cms.author.site.tag.dto.response.TagInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * TagMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface TagMapper {
    List<TagInternalResponse> selectTags(
            @Param("keyword") String keyword,
            @Param("displayLabel") String displayLabel,
            @Param("active") Boolean active,
            @Param("excluded") Boolean excluded,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    TagInternalResponse selectTag(@Param("id") long id);

    TagInternalResponse selectTagByNormalizedKeyword(@Param("normalizedKeyword") String normalizedKeyword);

    int insertTag(
            @Param("body") TagUpsertRequest body,
            @Param("displayLabel") String displayLabel,
            @Param("normalizedKeyword") String normalizedKeyword,
            @Param("userId") String userId);

    int updateTag(
            @Param("id") long id,
            @Param("body") TagUpsertRequest body,
            @Param("displayLabel") String displayLabel,
            @Param("normalizedKeyword") String normalizedKeyword,
            @Param("userId") String userId);

    int deleteTag(@Param("id") long id);

    int remapPostTag(@Param("sourceTagId") long sourceTagId, @Param("targetTagId") long targetTagId);

    int deletePostTagByTagId(@Param("tagId") long tagId);

    int insertMergeHistory(@Param("sourceTagId") long sourceTagId, @Param("targetTagId") long targetTagId,
            @Param("sourceKeyword") String sourceKeyword, @Param("targetKeyword") String targetKeyword,
            @Param("userId") String userId);
}
