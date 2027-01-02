package com.sunset.cms.worker.processing.alert.dto.response;

/** 알림 템플릿 조회 행(worker 렌더링용). */
public record AlertTemplateInternalResponse(
        String templateCode,
        String titleTpl,
        String bodyTpl,
        String emailTitleTpl,
        String emailBodyTpl) {
}
