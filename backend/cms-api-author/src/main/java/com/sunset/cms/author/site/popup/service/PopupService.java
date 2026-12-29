package com.sunset.cms.author.site.popup.service;

import com.sunset.cms.author.site.popup.dto.response.PopupResponse;

import com.sunset.cms.author.site.popup.dto.request.PopupUpsertRequest;
import com.sunset.cms.author.site.popup.dto.request.PopupListRequest;
import com.sunset.cms.author.site.popup.dto.row.PopupRow;
import com.sunset.cms.author.site.popup.mapper.PopupMapper;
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

/**
 * PopupService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class PopupService {
    private final PopupMapper popupMapper;

    @Transactional(readOnly = true)
    public List<PopupResponse> list(PopupListRequest filter) {
        PopupListRequest normalized = new PopupListRequest(
                CommonUtil.blankToNull(filter.title()),
                CommonUtil.blankToNull(filter.channel()),
                CommonUtil.blankToNull(filter.targetPath()),
                CommonUtil.blankToNull(filter.contentType()),
                CommonUtil.blankToNull(filter.bodyHtml()),
                CommonUtil.blankToNull(filter.imageUrl()),
                CommonUtil.blankToNull(filter.linkUrl()),
                CommonUtil.blankToNull(filter.dismissPolicy()),
                filter.dismissDays(),
                filter.priority(),
                filter.active(),
                CommonUtil.blankToNull(filter.sortBy()),
                CommonUtil.blankToNull(filter.sortDir()));
        List<PopupRow> rows = popupMapper.selectPopups(normalized);
        return PopupResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public PopupResponse get(long id) {
        PopupRow row = popupMapper.selectPopup(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return PopupResponse.from(row);
    }

    @Transactional
    public boolean create(PopupUpsertRequest body, Authentication authentication) {
        PopupUpsertRequest normalized = normalizeDismissPolicy(body);
        return popupMapper.insertPopup(normalized, requireUserId(authentication)) > 0;
    }

    @Transactional
    public boolean update(long id, PopupUpsertRequest body, Authentication authentication) {
        PopupUpsertRequest normalized = normalizeDismissPolicy(body);
        if (popupMapper.updatePopup(id, normalized, requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        if (popupMapper.deletePopup(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }

    private static PopupUpsertRequest normalizeDismissPolicy(PopupUpsertRequest body) {
        String dismissPolicy = CommonUtil.blankToNull(body.dismissPolicy());
        if (!"NONE".equals(dismissPolicy)
                && !"ONE_DAY".equals(dismissPolicy)
                && !"DAYS".equals(dismissPolicy)
                && !"UNTIL_END".equals(dismissPolicy)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 다시보지않기 정책입니다.");
        }
        Integer dismissDays = body.dismissDays();
        if ("DAYS".equals(dismissPolicy)) {
            if (dismissDays == null || dismissDays < 1 || dismissDays > 30) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "기간 지정 정책은 1~30일만 허용됩니다.");
            }
        } else {
            dismissDays = null;
        }
        return new PopupUpsertRequest(
                body.title(),
                body.channel(),
                body.targetPath(),
                body.contentType(),
                body.bodyHtml(),
                body.imageUrl(),
                body.linkUrl(),
                body.openInNewWindow(),
                body.hideForDay(),
                dismissPolicy,
                dismissDays,
                body.exposeFrom(),
                body.exposeTo(),
                body.priority(),
                body.active());
    }
}
