package com.sunset.cms.author.site.author.service;

import com.sunset.cms.author.site.post.dto.response.PostResponse;

import com.sunset.cms.author.site.author.dto.response.AuthorResponse;

import com.sunset.cms.author.site.author.dto.response.AuthorMappedPostResponse;

import com.sunset.cms.author.site.author.dto.request.AuthorUpsertRequest;
import com.sunset.cms.author.site.author.dto.row.AuthorMappedPostRow;
import com.sunset.cms.author.site.author.dto.row.AuthorRow;
import com.sunset.cms.author.site.author.mapper.AuthorMapper;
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
 * AuthorService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AuthorService {
    private final AuthorMapper authorMapper;

    @Transactional(readOnly = true)
    public List<AuthorResponse> list(
            String displayName,
            String organization,
            String positionName,
            String profileImageUrl,
            String bio,
            Boolean active,
            String sortBy,
            String sortDir) {
        List<AuthorRow> rows = authorMapper.selectAuthors(
                CommonUtil.blankToNull(displayName),
                CommonUtil.blankToNull(organization),
                CommonUtil.blankToNull(positionName),
                CommonUtil.blankToNull(profileImageUrl),
                CommonUtil.blankToNull(bio),
                active,
                CommonUtil.blankToNull(sortBy),
                CommonUtil.blankToNull(sortDir));
        return AuthorResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public AuthorResponse get(long id) {
        AuthorRow row = authorMapper.selectAuthor(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return AuthorResponse.from(row);
    }

    @Transactional
    public boolean create(AuthorUpsertRequest body, Authentication authentication) {
        return authorMapper.insertAuthor(body, requireUserId(authentication)) > 0;
    }

    @Transactional
    public boolean update(long id, AuthorUpsertRequest body, Authentication authentication) {
        if (authorMapper.updateAuthor(id, body, requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        authorMapper.deleteAuthorMappings(id);
        if (authorMapper.deleteAuthor(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional(readOnly = true)
    public List<AuthorMappedPostResponse> listMappedPosts(long authorId) {
        return AuthorMappedPostResponse.fromList(authorMapper.selectMappedPosts(authorId));
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
