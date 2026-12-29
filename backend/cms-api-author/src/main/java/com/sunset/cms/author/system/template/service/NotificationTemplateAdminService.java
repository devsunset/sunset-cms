package com.sunset.cms.author.system.template.service;

import com.sunset.cms.author.system.template.dto.response.NotificationTemplateResponse;

import com.sunset.cms.author.system.template.dto.row.NotificationTemplateRow;
import com.sunset.cms.author.system.template.dto.request.NotificationTemplateUpsertRequest;
import com.sunset.cms.author.system.template.dto.row.NotificationTemplateRow;
import com.sunset.cms.author.notification.mapper.NotificationMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 알림 템플릿 CRUD(슈퍼관리자). 컨트롤러는 위임만 담당한다.
 */
@Service
@RequiredArgsConstructor
/**
 * NotificationTemplateAdminService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class NotificationTemplateAdminService {

    private static final String TEMPLATE_CODE_PATTERN = "^[A-Z0-9-]+$";

    private final NotificationMapper notificationMapper;

    @Transactional(readOnly = true)
    public List<NotificationTemplateResponse> list() {
        List<NotificationTemplateRow> rows = notificationMapper.selectTemplates();
        long total = rows != null ? rows.size() : 0;
        if (rows == null) {
            return NotificationTemplateResponse.fromList(List.of());
        }
        return NotificationTemplateResponse.fromList(IntStream.range(0, rows.size())
                .mapToObj(i -> toRow(rows.get(i), total, i))
                .toList());
    }

    @Transactional(readOnly = true)
    public NotificationTemplateResponse get(String templateCode) {
        String code = CommonUtil.blankToNull(templateCode);
        if (code == null || !code.matches(TEMPLATE_CODE_PATTERN)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        NotificationTemplateRow t = notificationMapper.selectTemplateByCode(code);
        if (t == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return NotificationTemplateResponse.from(toRow(t));
    }

    @Transactional
    public boolean upsert(String templateCode, NotificationTemplateUpsertRequest body, Authentication authentication) {
        String code = CommonUtil.blankToNull(templateCode);
        if (code == null || !code.matches(TEMPLATE_CODE_PATTERN)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        UserPrincipal principal = requirePrincipal(authentication);
        NotificationTemplateRow existing = notificationMapper.selectTemplateByCode(code);
        if (existing != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 존재하는 템플릿 코드입니다. 삭제 후 다시 생성하세요.");
        }
        NotificationTemplateRow t = new NotificationTemplateRow(
                null,
                code,
                body.templateName().trim(),
                body.titleTpl(),
                body.bodyTpl(),
                CommonUtil.blankToNull(body.emailTitleTpl()),
                CommonUtil.blankToNull(body.emailBodyTpl()),
                principal.userId(),
                principal.userId(),
                null,
                null,
                null);
        notificationMapper.upsertTemplate(t);
        return true;
    }

    @Transactional
    public boolean update(String templateCode, NotificationTemplateUpsertRequest body, Authentication authentication) {
        String code = CommonUtil.blankToNull(templateCode);
        if (code == null || !code.matches(TEMPLATE_CODE_PATTERN)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        UserPrincipal principal = requirePrincipal(authentication);
        NotificationTemplateRow existing = notificationMapper.selectTemplateByCode(code);
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        NotificationTemplateRow t = new NotificationTemplateRow(
                null,
                code,
                body.templateName().trim(),
                body.titleTpl(),
                body.bodyTpl(),
                CommonUtil.blankToNull(body.emailTitleTpl()),
                CommonUtil.blankToNull(body.emailBodyTpl()),
                null,
                principal.userId(),
                null,
                null,
                null);
        notificationMapper.upsertTemplate(t);
        return true;
    }

    @Transactional
    public boolean delete(String templateCode, Authentication authentication) {
        String code = CommonUtil.blankToNull(templateCode);
        if (code == null || !code.matches(TEMPLATE_CODE_PATTERN)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        UserPrincipal principal = requirePrincipal(authentication);
        int deleted = notificationMapper.softDeleteTemplateByCode(code, principal.userId(), principal.userId());
        if (deleted <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    private static NotificationTemplateRow toRow(NotificationTemplateRow t) {
        return new NotificationTemplateRow(
                t.id(),
                t.templateCode(),
                t.templateName(),
                t.titleTpl(),
                t.bodyTpl(),
                t.emailTitleTpl(),
                t.emailBodyTpl(),
                t.createdBy(),
                t.updatedBy(),
                t.createdAt(),
                t.updatedAt(),
                t.listNo());
    }

    private static NotificationTemplateRow toRow(NotificationTemplateRow t, long total, int index) {
        if (t == null) {
            return null;
        }
        return toRow(t.withListNo(Math.max(1L, total - index)));
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
