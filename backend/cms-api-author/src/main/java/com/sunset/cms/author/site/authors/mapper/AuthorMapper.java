package com.sunset.cms.author.site.authors.mapper;

import com.sunset.cms.author.site.authors.dto.request.AuthorUpsertRequest;
import com.sunset.cms.author.site.authors.dto.row.AuthorMappedPostRow;
import com.sunset.cms.author.site.authors.dto.row.AuthorRow;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * AuthorMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface AuthorMapper {
    List<AuthorRow> selectAuthors(
            @Param("displayName") String displayName,
            @Param("organization") String organization,
            @Param("positionName") String positionName,
            @Param("profileImageUrl") String profileImageUrl,
            @Param("bio") String bio,
            @Param("active") Boolean active,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    AuthorRow findAuthor(@Param("id") long id);

    int insertAuthor(@Param("body") AuthorUpsertRequest body, @Param("userId") String userId);

    int updateAuthor(@Param("id") long id, @Param("body") AuthorUpsertRequest body, @Param("userId") String userId);

    int deleteAuthor(@Param("id") long id);

    int deleteAuthorMappings(@Param("authorId") long authorId);

    List<AuthorMappedPostRow> selectMappedPosts(@Param("authorId") long authorId);
}
