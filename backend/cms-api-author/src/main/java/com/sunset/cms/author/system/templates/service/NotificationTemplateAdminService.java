package com.sunset.cms.author.system.templates.service;

import com.sunset.cms.author.system.templates.dto.entity.NotificationTemplateEntity;
import com.sunset.cms.author.system.templates.dto.request.NotificationTemplateUpsertRequest;
import com.sunset.cms.author.system.templates.dto.row.NotificationTemplateRow;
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
    public List<NotificationTemplateRow> list() {
        List<NotificationTemplateEntity> rows = notificationMapper.selectTemplates();
        long total = rows != null ? rows.size() : 0;
        if (rows == null) {
            return List.of();
        }
        return IntStream.range(0, rows.size())
                .mapToObj(i -> toRow(rows.get(i), total, i))
                .toList();
    }

    @Transactional(readOnly = true)
    public NotificationTemplateRow get(String templateCode) {
        String code = CommonUtil.blankToNull(templateCode);
        if (code == null || !code.matches(TEMPLATE_CODE_PATTERN)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        NotificationTemplateEntity t = notificationMapper.findTemplateByCode(code);
        if (t == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return toRow(t);
    }

    @Transactional
    public boolean upsert(String templateCode, NotificationTemplateUpsertRequest body, Authentication authentication) {
        String code = CommonUtil.blankToNull(templateCode);
        if (code == null || !code.matches(TEMPLATE_CODE_PATTERN)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        UserPrincipal principal = requirePrincipal(authentication);
        NotificationTemplateEntity existing = notificationMapper.findTemplateByCode(code);
        if (existing != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 존재하는 템플릿 코드입니다. 삭제 후 다시 생성하세요.");
        }
        NotificationTemplateEntity t = new NotificationTemplateEntity();
        t.setTemplateCode(code);
        t.setTemplateName(body.templateName().trim());
        t.setTitleTpl(body.titleTpl());
        t.setBodyTpl(body.bodyTpl());
        t.setEmailTitleTpl(CommonUtil.blankToNull(body.emailTitleTpl()));
        t.setEmailBodyTpl(CommonUtil.blankToNull(body.emailBodyTpl()));
        t.setCreatedBy(principal.userId());
        t.setUpdatedBy(principal.userId());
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
        NotificationTemplateEntity existing = notificationMapper.findTemplateByCode(code);
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        NotificationTemplateEntity t = new NotificationTemplateEntity();
        t.setTemplateCode(code);
        t.setTemplateName(body.templateName().trim());
        t.setTitleTpl(body.titleTpl());
        t.setBodyTpl(body.bodyTpl());
        t.setEmailTitleTpl(CommonUtil.blankToNull(body.emailTitleTpl()));
        t.setEmailBodyTpl(CommonUtil.blankToNull(body.emailBodyTpl()));
        t.setUpdatedBy(principal.userId());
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

    private static NotificationTemplateRow toRow(NotificationTemplateEntity t) {
        return new NotificationTemplateRow(
                t.getId(),
                t.getTemplateCode(),
                t.getTemplateName(),
                t.getTitleTpl(),
                t.getBodyTpl(),
                t.getEmailTitleTpl(),
                t.getEmailBodyTpl(),
                t.getCreatedBy(),
                t.getUpdatedBy(),
                t.getCreatedAt(),
                t.getUpdatedAt(),
                t.getListNo());
    }

    private static NotificationTemplateRow toRow(NotificationTemplateEntity t, long total, int index) {
        if (t == null) {
            return null;
        }
        t.setListNo(Math.max(1L, total - index));
        return toRow(t);
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
