-- 만료 알림·승인 기한(SLA) 알림 (worker AlertNotificationProcessor)
-- 1) 중복 발송 방지 원장: alert_key 1건당 알림 1건만 생성된다.
--    키 예: CONTENT_EXPIRY:{contentId}:{expiresAtEpoch}:{leadDays}
--           CONTENT_EXPIRED:{contentId}:{expiresAtEpoch}
--           APPROVAL_SLA_DUE_SOON:{requestId}:{stageNo}:{dueEpoch}
--           APPROVAL_SLA_OVERDUE:{requestId}:{stageNo}:{dueEpoch}:{overdueDayBucket}
CREATE TABLE cms_alert_dispatch (
    alert_key VARCHAR(200) PRIMARY KEY,
    alert_type VARCHAR(50) NOT NULL,
    notification_id BIGINT REFERENCES cms_notification(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE cms_alert_dispatch IS '시스템 알림(만료·승인 SLA) 중복 발송 방지 원장. alert_key 유일성으로 같은 사건의 재발송을 막는다';
COMMENT ON COLUMN cms_alert_dispatch.alert_key IS '사건 식별 키(대상·기준 시각·단계 포함). 만료일/기한이 바뀌면 새 키가 되어 다시 알린다';
COMMENT ON COLUMN cms_alert_dispatch.alert_type IS 'CONTENT_EXPIRING_SOON, CONTENT_EXPIRED, APPROVAL_SLA_DUE_SOON, APPROVAL_SLA_OVERDUE';
COMMENT ON COLUMN cms_alert_dispatch.notification_id IS '생성된 인박스 알림 ID(cms_notification.id)';
CREATE INDEX idx_alert_dispatch_created_at ON cms_alert_dispatch (created_at DESC);
COMMENT ON INDEX idx_alert_dispatch_created_at IS '알림 발송 이력 최신순 조회 최적화';

-- 2) 알림 템플릿 시드. 관리자가 인박스 템플릿 화면에서 문구를 바꿀 수 있고,
--    템플릿이 삭제된 경우 worker는 내장 기본 문구로 발송을 계속한다.
INSERT INTO cms_notification_template (
        template_code, template_name, title_tpl, body_tpl, email_title_tpl, email_body_tpl
    )
VALUES (
        'CONTENT_EXPIRING_SOON',
        '콘텐츠 만료 임박',
        '콘텐츠 만료 임박 — ${title}',
        E'발행 콘텐츠가 곧 만료됩니다.\n\n• 콘텐츠: ${title}\n• 만료 시각: ${expiresAt}\n• 남은 기간: ${remainingLabel}\n\n만료되면 공개 화면에서 제외되고 보관 상태로 전환됩니다. 계속 게시하려면 만료일을 연장하세요.\n링크: ${linkLabel}',
        '[SUNSET CMS] 콘텐츠 만료 임박 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS 발행 콘텐츠 만료 임박 알림입니다.\n\n• 콘텐츠: ${title}\n• 만료 시각: ${expiresAt}\n• 남은 기간: ${remainingLabel}\n\n만료되면 공개 화면에서 제외됩니다. 계속 게시하려면 만료일을 연장하세요.\n바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'CONTENT_EXPIRED',
        '콘텐츠 만료',
        '콘텐츠가 만료되었습니다 — ${title}',
        E'발행 콘텐츠가 만료되어 공개 화면에서 제외되고 보관 상태로 전환됩니다.\n\n• 콘텐츠: ${title}\n• 만료 시각: ${expiresAt}\n\n다시 게시하려면 만료일을 조정하고 재발행하세요.\n링크: ${linkLabel}',
        '[SUNSET CMS] 콘텐츠 만료 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS 발행 콘텐츠가 만료되었습니다.\n\n• 콘텐츠: ${title}\n• 만료 시각: ${expiresAt}\n\n다시 게시하려면 만료일을 조정하고 재발행하세요.\n바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'APPROVAL_SLA_DUE_SOON',
        '결재 기한 임박',
        '결재 기한 임박 — ${title}',
        E'결재 기한이 임박했습니다.\n\n• 신청 건: ${title}\n• 대상 콘텐츠: ${contentTitles}\n• 현재 단계: ${stageNo}단계\n• 요청자: ${requester}\n• 결재 기한: ${dueAt} (${remainingLabel})\n\n기한 안에 승인 또는 반려해 주세요.\n링크: ${linkLabel}',
        '[SUNSET CMS] 결재 기한 임박 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS 결재 기한 임박 알림입니다.\n\n• 신청 건: ${title}\n• 대상 콘텐츠: ${contentTitles}\n• 현재 단계: ${stageNo}단계\n• 요청자: ${requester}\n• 결재 기한: ${dueAt} (${remainingLabel})\n\n기한 안에 승인 또는 반려해 주세요.\n바로가기: ${linkLabel}\n\n감사합니다.'
    ),
    (
        'APPROVAL_SLA_OVERDUE',
        '결재 기한 초과',
        '결재 기한 초과 — ${title}',
        E'결재 기한을 초과했습니다.\n\n• 신청 건: ${title}\n• 대상 콘텐츠: ${contentTitles}\n• 현재 단계: ${stageNo}단계\n• 요청자: ${requester}\n• 결재 기한: ${dueAt} (${overdueLabel})\n\n즉시 승인 또는 반려해 주세요. 처리 전까지 하루 한 번 다시 알립니다.\n링크: ${linkLabel}',
        '[SUNSET CMS] 결재 기한 초과 — ${title}',
        E'안녕하세요.\n\nSUNSET CMS 결재 기한 초과 알림입니다.\n\n• 신청 건: ${title}\n• 대상 콘텐츠: ${contentTitles}\n• 현재 단계: ${stageNo}단계\n• 요청자: ${requester}\n• 결재 기한: ${dueAt} (${overdueLabel})\n\n즉시 승인 또는 반려해 주세요.\n바로가기: ${linkLabel}\n\n감사합니다.'
    )
ON CONFLICT (template_code) DO UPDATE SET
    template_name = EXCLUDED.template_name,
    title_tpl = EXCLUDED.title_tpl,
    body_tpl = EXCLUDED.body_tpl,
    email_title_tpl = EXCLUDED.email_title_tpl,
    email_body_tpl = EXCLUDED.email_body_tpl,
    updated_at = NOW(),
    deleted_at = NULL,
    deleted_by = NULL;
