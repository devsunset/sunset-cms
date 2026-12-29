package com.sunset.cms.author.site.post.service;

import com.sunset.cms.author.site.post.dto.response.PostGroupResponse;

import com.sunset.cms.author.site.post.dto.response.PostResponse;

import com.sunset.cms.author.site.post.dto.request.PostGroupUpsertRequest;
import com.sunset.cms.author.site.post.dto.request.PostUpsertRequest;
import com.sunset.cms.author.site.post.dto.row.PostGroupRow;
import com.sunset.cms.author.site.post.dto.row.PostRow;
import com.sunset.cms.author.site.post.mapper.PostMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * PostService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class PostService {
    private final PostMapper postMapper;

    @Transactional(readOnly = true)
    public List<PostGroupResponse> listGroups() {
        List<PostGroupRow> rows = postMapper.selectGroups();
        return PostGroupResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional
    public boolean createGroup(PostGroupUpsertRequest body, Authentication authentication) {
        String userId = requireUserId(authentication);
        return postMapper.insertGroup(body, userId) > 0;
    }

    @Transactional
    public boolean updateGroup(long id, PostGroupUpsertRequest body, Authentication authentication) {
        String userId = requireUserId(authentication);
        if (postMapper.updateGroup(id, body, userId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean deleteGroup(long id) {
        if (postMapper.countPostsByGroupId(id) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "게시물이 연결된 그룹은 삭제할 수 없습니다.");
        }
        if (postMapper.deleteGroup(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional(readOnly = true)
    public List<PostResponse> listPosts(String groupCode, String title, String status, Integer viewCount,
            String sortBy, String sortDir) {
        List<PostRow> rows = postMapper.selectPosts(
                CommonUtil.blankToNull(groupCode), CommonUtil.blankToNull(title), CommonUtil.blankToNull(status),
                viewCount, CommonUtil.blankToNull(sortBy), CommonUtil.blankToNull(sortDir));
        return PostResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public PostResponse getPost(long id) {
        PostRow row = postMapper.selectPost(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return PostResponse.from(row);
    }

    @Transactional
    public boolean createPost(PostUpsertRequest body, Authentication authentication) {
        validateStatus(body.status());
        requireGroup(body.groupId());
        String userId = requireUserId(authentication);
        return postMapper.insertPost(body, userId) > 0;
    }

    @Transactional
    public boolean updatePost(long id, PostUpsertRequest body, Authentication authentication) {
        validateStatus(body.status());
        requireGroup(body.groupId());
        String userId = requireUserId(authentication);
        if (postMapper.updatePost(id, body, userId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean deletePost(long id) {
        if (postMapper.deletePost(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean incrementPostViewCount(long id) {
        if (postMapper.incrementViewCount(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    private void requireGroup(Long groupId) {
        if (groupId == null || postMapper.countGroupById(groupId) <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "존재하지 않는 게시물 그룹입니다.");
        }
    }

    private static void validateStatus(String status) {
        String normalized = CommonUtil.blankToNull(status);
        if (!"DRAFT".equals(normalized) && !"PUBLISHED".equals(normalized) && !"ARCHIVED".equals(normalized)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 게시물 상태값입니다.");
        }
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
