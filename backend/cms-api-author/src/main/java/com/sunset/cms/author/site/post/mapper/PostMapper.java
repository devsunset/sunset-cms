package com.sunset.cms.author.site.post.mapper;

import com.sunset.cms.author.site.post.dto.request.PostGroupUpsertRequest;
import com.sunset.cms.author.site.post.dto.request.PostUpsertRequest;
import com.sunset.cms.author.site.post.dto.response.PostGroupInternalResponse;
import com.sunset.cms.author.site.post.dto.response.PostInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * PostMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface PostMapper {
    List<PostGroupInternalResponse> selectGroups();

    int insertGroup(@Param("body") PostGroupUpsertRequest body, @Param("userId") String userId);

    int updateGroup(@Param("id") long id, @Param("body") PostGroupUpsertRequest body, @Param("userId") String userId);

    long countPostsByGroupId(@Param("groupId") long groupId);

    long countGroupById(@Param("groupId") long groupId);

    int deleteGroup(@Param("id") long id);

    List<PostInternalResponse> selectPosts(
            @Param("groupCode") String groupCode,
            @Param("title") String title,
            @Param("status") String status,
            @Param("viewCount") Integer viewCount,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    PostInternalResponse selectPost(@Param("id") long id);

    int insertPost(@Param("body") PostUpsertRequest body, @Param("userId") String userId);

    int updatePost(@Param("id") long id, @Param("body") PostUpsertRequest body, @Param("userId") String userId);

    int incrementViewCount(@Param("id") long id);

    int deletePost(@Param("id") long id);
}
