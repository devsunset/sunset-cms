package com.sunset.cms.author.site.tag.service;

import com.sunset.cms.author.site.tag.dto.response.TagResponse;

import com.sunset.cms.author.site.tag.dto.request.TagMergeRequest;
import com.sunset.cms.author.site.tag.dto.request.TagUpsertRequest;
import com.sunset.cms.author.site.tag.dto.row.TagRow;
import com.sunset.cms.author.site.tag.mapper.TagMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * TagService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class TagService {
    private final TagMapper tagMapper;

    @Transactional(readOnly = true)
    public List<TagResponse> list(String keyword, String displayLabel, Boolean active, Boolean excluded,
            String sortBy, String sortDir) {
        List<TagRow> rows = tagMapper.selectTags(keyword, displayLabel, active, excluded, sortBy, sortDir);
        return TagResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public TagResponse get(long id) {
        TagRow row = tagMapper.selectTag(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return TagResponse.from(row);
    }

    @Transactional
    public boolean create(TagUpsertRequest body, Authentication authentication) {
        String normalizedKeyword = normalize(body.keyword());
        String displayLabel = resolveDisplayLabel(body.displayLabel(), body.keyword());
        if (tagMapper.selectTagByNormalizedKeyword(normalizedKeyword) != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일한 태그가 이미 존재합니다.");
        }
        return tagMapper.insertTag(body, displayLabel, normalizedKeyword, requireUserId(authentication)) > 0;
    }

    @Transactional
    public boolean update(long id, TagUpsertRequest body, Authentication authentication) {
        String normalizedKeyword = normalize(body.keyword());
        String displayLabel = resolveDisplayLabel(body.displayLabel(), body.keyword());
        TagRow duplicate = tagMapper.selectTagByNormalizedKeyword(normalizedKeyword);
        if (duplicate != null && duplicate.id() != id) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일한 태그가 이미 존재합니다.");
        }
        if (tagMapper.updateTag(id, body, displayLabel, normalizedKeyword, requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        if (tagMapper.deleteTag(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean merge(TagMergeRequest body, Authentication authentication) {
        if (body.sourceTagId().equals(body.targetTagId())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 태그로 병합할 수 없습니다.");
        }
        TagRow source = tagMapper.selectTag(body.sourceTagId());
        TagRow target = tagMapper.selectTag(body.targetTagId());
        if (source == null || target == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        tagMapper.remapPostTag(body.sourceTagId(), body.targetTagId());
        tagMapper.deletePostTagByTagId(body.sourceTagId());
        // 이력을 먼저 남긴다. 출발 태그를 지우면 FK(ON DELETE SET NULL)로
        // source_tag_id는 비워지고, 키워드 스냅샷이 감사 기록으로 남는다(V5).
        tagMapper.insertMergeHistory(body.sourceTagId(), body.targetTagId(),
                source.keyword(), target.keyword(), requireUserId(authentication));
        tagMapper.deleteTag(body.sourceTagId());
        return true;
    }

    private static String normalize(String keyword) {
        return keyword == null ? "" : keyword.trim().replaceAll("\\s+", " ").toLowerCase();
    }

    private static String resolveDisplayLabel(String displayLabel, String keyword) {
        if (displayLabel != null && !displayLabel.trim().isEmpty()) {
            return displayLabel.trim();
        }
        return keyword == null ? "" : keyword.trim();
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
