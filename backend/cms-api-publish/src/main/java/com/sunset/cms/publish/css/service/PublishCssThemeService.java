package com.sunset.cms.publish.css.service;

import com.sunset.cms.publish.css.dto.response.PublishCssThemeInternalResponse;
import com.sunset.cms.publish.css.dto.response.PublishCssThemeResponse;
import com.sunset.cms.publish.css.mapper.PublishCssThemeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 공개 CSS 테마 조회 서비스.
 * 적용 테마 해석과 해시 URL 본문 조회를 담당하며, 본문은 저장 시 보안 검사를 통과한 것만 존재한다.
 */
@Service
@RequiredArgsConstructor
public class PublishCssThemeService {
    private final PublishCssThemeMapper publishCssThemeMapper;

    /** 적용할 테마 정보(해시 URL 포함). 적용된 테마가 없으면 null. */
    @Transactional(readOnly = true)
    public PublishCssThemeResponse resolve(Long menuId, Long contentId, boolean home) {
        return PublishCssThemeResponse.from(
                publishCssThemeMapper.selectResolvedTheme(menuId, contentId, home));
    }

    /** 해시로 CSS 본문을 조회한다. 없으면 null(컨트롤러가 404로 응답). */
    @Transactional(readOnly = true)
    public String cssBodyByHash(String contentHash) {
        PublishCssThemeInternalResponse row = publishCssThemeMapper.selectThemeByHash(contentHash);
        return row == null ? null : row.cssBody();
    }
}
