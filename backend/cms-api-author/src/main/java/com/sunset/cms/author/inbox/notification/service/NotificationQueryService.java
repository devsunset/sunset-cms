package com.sunset.cms.author.inbox.notification.service;

import com.sunset.cms.author.inbox.notification.dto.response.NotificationRecipientStatusResponse;

import com.sunset.cms.author.inbox.notification.dto.response.NotificationResponse;

import com.sunset.cms.author.inbox.notification.dto.response.NotificationInboxResponse;

import com.sunset.cms.author.inbox.notification.dto.response.NotificationInternalResponse;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationInternalRequest;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationInboxListInternalRequest;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationInboxInternalResponse;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationRecipientStatusInternalResponse;
import com.sunset.cms.author.inbox.notification.mapper.NotificationMapper;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 인박스(알림) 조회 전용 서비스.
 * <p>컨트롤러의 파라미터 정규화/검증/목록 번호 계산을 이곳으로 내린다.</p>
 */
@Service
@RequiredArgsConstructor
public class NotificationQueryService {

    private static final int MAX_SIZE = 100;

    private static final String BOX_RECEIVED = "RECEIVED";
    private static final String BOX_SENT = "SENT";

    private static final Set<String> ALLOWED_READ_STATUS = Set.of("UNREAD", "READ", "ALL");

    private final NotificationMapper notificationMapper;

    @Transactional(readOnly = true)
    public SearchResultResponse<NotificationInboxResponse> listInbox(NotificationInboxListInternalRequest raw, UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        NotificationInboxListInternalRequest q = raw != null
                ? raw
                : new NotificationInboxListInternalRequest(null, null, null, null, null, null, null, null, 0, 20);
        int page = CommonUtil.normalizePage(q.page());
        int size = CommonUtil.normalizePageSize(q.size(), MAX_SIZE, 20);
        int offset = page * size;

        String boxNorm = normalizeBox(q.box());
        boolean sentBox = BOX_SENT.equals(boxNorm);
        NotificationInternalRequest p = new NotificationInternalRequest(
                sentBox ? null : principal.userId(),
                sentBox ? principal.userId() : null,
                sentBox ? null : q.unreadOnly(),
                CommonUtil.blankToNull(q.type()),
                CommonUtil.blankToNull(q.templateCode()),
                CommonUtil.blankToNull(q.counterpartyName()),
                sentBox ? null : resolveReadStatus(q.readStatus(), q.unreadOnly()),
                q.from(),
                q.to(),
                offset,
                size);

        List<NotificationInboxInternalResponse> items;
        final long total;
        if (sentBox) {
            items = notificationMapper.selectSentBoxList(p);
            total = notificationMapper.countSentBox(p);
        } else {
            items = notificationMapper.selectInboxList(p);
            total = notificationMapper.countInbox(p);
        }
        items = CommonUtil.withDescendingListNo(items, total, offset, NotificationInboxInternalResponse::withListNo);
        return SearchResultResponse.of(total, page, size, NotificationInboxResponse.fromList(items == null ? List.of() : items));
    }

    @Transactional(readOnly = true)
    public NotificationInboxResponse getInbox(long id, UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        NotificationInboxInternalResponse row = notificationMapper.selectInboxById(id, principal.userId());
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return NotificationInboxResponse.from(row);
    }

    @Transactional
    public boolean markRead(long id, UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        notificationMapper.markRead(id, principal.userId());
        return true;
    }

    @Transactional
    public int markAllRead(String type, OffsetDateTime from, OffsetDateTime to, UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        NotificationInternalRequest q = new NotificationInternalRequest(
                principal.userId(),
                null,
                null,
                CommonUtil.blankToNull(type),
                null,
                null,
                null,
                from,
                to,
                null,
                null);
        return notificationMapper.markAllRead(q);
    }

    @Transactional(readOnly = true)
    public long unreadCount(UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        return notificationMapper.countUnread(principal.userId());
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<NotificationResponse> listSent(
            String type,
            OffsetDateTime from,
            OffsetDateTime to,
            int page,
            int size,
            UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        int p = CommonUtil.normalizePage(page);
        int s = CommonUtil.normalizePageSize(size, MAX_SIZE, 20);
        int offset = p * s;

        NotificationInternalRequest q = new NotificationInternalRequest(
                null,
                principal.userId(),
                null,
                CommonUtil.blankToNull(type),
                null,
                null,
                null,
                from,
                to,
                offset,
                s);
        List<NotificationInternalResponse> items = notificationMapper.selectSentList(q);
        long total = notificationMapper.countSent(q);
        return SearchResultResponse.of(total, p, s, NotificationResponse.fromList(items == null ? List.of() : items));
    }

    @Transactional(readOnly = true)
    public List<NotificationRecipientStatusResponse> recipientsStatus(long id, UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return NotificationRecipientStatusResponse.fromList(notificationMapper.selectRecipientsStatusForSender(id, principal.userId()));
    }

    private static String normalizeBox(String raw) {
        String t = CommonUtil.blankToNull(raw);
        if (t == null) {
            return BOX_RECEIVED;
        }
        String u = t.toUpperCase(Locale.ROOT);
        if (BOX_SENT.equals(u)) {
            return BOX_SENT;
        }
        return BOX_RECEIVED;
    }

    /**
     * readStatus 우선(UNREAD/READ/ALL). 없고 unreadOnly=true면 UNREAD로 간주(하위 호환).
     */
    private static String resolveReadStatus(String readStatusRaw, Boolean unreadOnly) {
        String rs = CommonUtil.parseAllowedUpperOrNull(readStatusRaw, ALLOWED_READ_STATUS);
        if (rs != null) {
            if ("ALL".equals(rs)) {
                return null;
            }
            return rs;
        }
        if (Boolean.TRUE.equals(unreadOnly)) {
            return "UNREAD";
        }
        return null;
    }
}

