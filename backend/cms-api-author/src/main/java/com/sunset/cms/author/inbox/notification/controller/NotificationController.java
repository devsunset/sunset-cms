package com.sunset.cms.author.inbox.notification.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationResponse;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationInboxListInternalRequest;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationInboxResponse;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationRecipientStatusResponse;
import com.sunset.cms.author.inbox.notification.service.NotificationQueryService;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;
/**
 * NotificationController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "Notification", description = "인박스(알림) API")
@RestController
@RequestMapping("/api/admin/notifications")
@Validated
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationQueryService notificationQueryService;

    @Operation(summary = "인박스 알림 목록")
    @GetMapping
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<NotificationInboxResponse>>> listInbox(
            @RequestParam(defaultValue = "RECEIVED") String box,
            @RequestParam(required = false) Boolean unreadOnly,
            @RequestParam(required = false) String readStatus,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String templateCode,
            @RequestParam(required = false) String counterpartyName,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        notificationQueryService.listInbox(
                                new NotificationInboxListInternalRequest(
                                        box, unreadOnly, readStatus, type, templateCode, counterpartyName, from, to, page, size),
                                principal)));
    }

    @Operation(summary = "인박스 알림 단건")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<NotificationInboxResponse>> getInbox(
            @PathVariable long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(notificationQueryService.getInbox(id, principal)));
    }

    @Operation(summary = "알림 읽음 처리(idempotent)")
    @PostMapping("/{id}/read")
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<Boolean>> markRead(
            @PathVariable long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(notificationQueryService.markRead(id, principal)));
    }

    @Operation(summary = "알림 전체 읽음 처리(필터 옵션)")
    @PostMapping("/read-all")
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<Integer>> markAllRead(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(notificationQueryService.markAllRead(type, from, to, principal)));
    }

    @Operation(summary = "미확인 알림 개수")
    @GetMapping("/unread-count")
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<Long>> unreadCount(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(notificationQueryService.unreadCount(principal)));
    }

    @Operation(summary = "내가 보낸 알림 목록")
    @GetMapping("/sent")
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<SearchResultResponse<NotificationResponse>>> listSent(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(
                ApiResponse.ok(notificationQueryService.listSent(type, from, to, page, size, principal)));
    }

    @Operation(summary = "내가 보낸 알림의 수신 확인(상대방 읽음 여부)")
    @GetMapping("/{id}/recipients")
    @PreAuthorize("@perm.has('INBOX','READ')")
    public ResponseEntity<ApiResponse<List<NotificationRecipientStatusResponse>>> recipientsStatus(
            @PathVariable long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(notificationQueryService.recipientsStatus(id, principal)));
    }
}

