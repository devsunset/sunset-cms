package com.sunset.cms.worker.processing.alert;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.alert.ApprovalSlaPolicy;
import com.sunset.cms.common.mail.port.OutboundEmailPort;
import com.sunset.cms.worker.processing.alert.dto.response.AlertRecipientEmailInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.AlertTemplateInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.ExpiringContentInternalResponse;
import com.sunset.cms.worker.processing.alert.dto.response.PendingApprovalInternalResponse;
import com.sunset.cms.worker.processing.alert.mapper.AlertNotificationMapper;
import java.lang.reflect.Field;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AlertNotificationProcessorTest {

    private static final OffsetDateTime NOW =
            OffsetDateTime.of(2027, 1, 2, 12, 0, 0, 0, ZoneOffset.ofHours(9));

    private AlertNotificationMapper mapper;
    private OutboundEmailPort emailPort;
    private AlertNotificationProcessor processor;

    @BeforeEach
    void setUp() throws Exception {
        mapper = mock(AlertNotificationMapper.class);
        emailPort = mock(OutboundEmailPort.class);
        processor = new AlertNotificationProcessor(mapper, emailPort, null);
        setField("enabled", true);
        setField("leadDaysConfig", "7,1");
        setField("expiredLookbackDays", 7);
        setField("slaHoursNormal", 48);
        setField("slaHoursUrgent", 8);
        setField("dueSoonHours", 4);
        setField("batchSize", 200);
        Field self = AlertNotificationProcessor.class.getDeclaredField("self");
        self.setAccessible(true);
        self.set(processor, processor);

        when(mapper.selectExpiringContents(anyInt(), anyInt())).thenReturn(List.of());
        when(mapper.selectExpiredContents(anyInt(), anyInt())).thenReturn(List.of());
        when(mapper.selectPendingApprovals(anyInt())).thenReturn(List.of());
        when(mapper.claimDispatch(anyString(), anyString())).thenReturn(1);
        when(mapper.insertNotification(anyString(), anyString(), anyString(), anyString(),
                anyString(), anyMap())).thenReturn(99L);
        when(mapper.selectTemplateByCode(anyString())).thenReturn(null);
        when(mapper.selectEmailsByUserIds(anyList())).thenReturn(List.of());
    }

    private void setField(String name, Object value) throws Exception {
        Field field = AlertNotificationProcessor.class.getDeclaredField(name);
        field.setAccessible(true);
        field.set(processor, value);
    }

    @Test
    void expiringSoonSentToAuthorAndPublishersWithStudioLink() {
        when(mapper.selectExpiringContents(7, 200)).thenReturn(List.of(
                new ExpiringContentInternalResponse(5L, "공지", "author1", NOW.plusDays(3))));
        when(mapper.selectExpiryRecipientIds("author1")).thenReturn(List.of("author1", "editor1"));

        int sent = processor.runCycle(NOW);

        assertThat(sent).isEqualTo(1);
        verify(mapper).claimDispatch(contains("CONTENT_EXPIRY:5:"), eq("CONTENT_EXPIRING_SOON"));
        verify(mapper).insertNotification(eq("CONTENT_EXPIRING_SOON"), eq("CONTENT_EXPIRING_SOON"),
                contains("공지"), contains("3일"), eq("CONTENT_STUDIO"), eq(java.util.Map.of("id", 5L)));
        verify(mapper).insertRecipients(99L, List.of("author1", "editor1"));
        verify(mapper).linkDispatchNotification(contains("CONTENT_EXPIRY:5:"), eq(99L));
        // 이메일 주소가 없으면 SKIPPED 로그만 남는다.
        verify(mapper).insertDeliveryLog(99L, "EMAIL", "SKIPPED", "no recipient email address");
    }

    @Test
    void duplicateDispatchKeySkipsNotification() {
        when(mapper.selectExpiringContents(7, 200)).thenReturn(List.of(
                new ExpiringContentInternalResponse(5L, "공지", "author1", NOW.plusHours(12))));
        when(mapper.selectExpiryRecipientIds("author1")).thenReturn(List.of("author1"));
        when(mapper.claimDispatch(anyString(), anyString())).thenReturn(0);

        int sent = processor.runCycle(NOW);

        assertThat(sent).isZero();
        verify(mapper, never()).insertNotification(anyString(), anyString(), anyString(),
                anyString(), anyString(), anyMap());
        verify(mapper, never()).insertRecipients(anyLong(), anyList());
    }

    @Test
    void expiredContentSentOnce() {
        when(mapper.selectExpiredContents(7, 200)).thenReturn(List.of(
                new ExpiringContentInternalResponse(7L, "옛 공지", "author1", NOW.minusHours(2))));
        when(mapper.selectExpiryRecipientIds("author1")).thenReturn(List.of("editor1"));

        int sent = processor.runCycle(NOW);

        assertThat(sent).isEqualTo(1);
        verify(mapper).claimDispatch(contains("CONTENT_EXPIRED:7:"), eq("CONTENT_EXPIRED"));
        verify(mapper).insertNotification(eq("CONTENT_EXPIRED"), anyString(),
                contains("옛 공지"), anyString(), eq("CONTENT_STUDIO"), anyMap());
    }

    @Test
    void noRecipientsDoesNotClaimDispatch() {
        when(mapper.selectExpiredContents(7, 200)).thenReturn(List.of(
                new ExpiringContentInternalResponse(7L, "옛 공지", null, NOW.minusHours(2))));
        when(mapper.selectExpiryRecipientIds(null)).thenReturn(List.of());

        int sent = processor.runCycle(NOW);

        assertThat(sent).isZero();
        verify(mapper, never()).claimDispatch(anyString(), anyString());
    }

    @Test
    void slaDueSoonSentToPendingApprovers() {
        // 일반 48시간 중 45시간 경과 → 남은 3시간, 임박 구간(4시간) 안.
        when(mapper.selectPendingApprovals(200)).thenReturn(List.of(
                new PendingApprovalInternalResponse(10L, "NORMAL", "IN_REVIEW", "req1", "요청자",
                        2, NOW.minusHours(45), "발행 건", 1)));
        when(mapper.selectPendingApproverIds(10L, 2)).thenReturn(List.of("approver1"));
        when(mapper.selectEmailsByUserIds(List.of("approver1"))).thenReturn(
                List.of(new AlertRecipientEmailInternalResponse("approver1", "a@example.com")));

        int sent = processor.runCycle(NOW);

        assertThat(sent).isEqualTo(1);
        verify(mapper).claimDispatch(contains("APPROVAL_SLA_DUE_SOON:10:2:"), eq("APPROVAL_SLA_DUE_SOON"));
        verify(mapper).insertNotification(eq("APPROVAL_SLA_DUE_SOON"), anyString(),
                contains("발행 건"), contains("3시간"), eq("DEPLOY_REQUEST_DETAIL"), anyMap());
        verify(emailPort, times(1)).send(any());
        verify(mapper).insertDeliveryLog(99L, "EMAIL", "SUCCESS", null);
    }

    @Test
    void slaOverdueUsesDailyBucketAndUrgentHours() {
        // 긴급 8시간, 30시간 경과 → 22시간 초과, 버킷 0일차.
        when(mapper.selectPendingApprovals(200)).thenReturn(List.of(
                new PendingApprovalInternalResponse(11L, "URGENT", "SUBMITTED", "req1", "요청자",
                        1, NOW.minusHours(30), "긴급 건", 3)));
        when(mapper.selectPendingApproverIds(11L, 1)).thenReturn(List.of("approver1", "approver2"));

        int sent = processor.runCycle(NOW);

        assertThat(sent).isEqualTo(1);
        verify(mapper).claimDispatch(contains("APPROVAL_SLA_OVERDUE:11:1:"), eq("APPROVAL_SLA_OVERDUE"));
        verify(mapper).claimDispatch(contains(":0"), eq("APPROVAL_SLA_OVERDUE"));
        verify(mapper).insertNotification(eq("APPROVAL_SLA_OVERDUE"), anyString(),
                contains("긴급 건 외 2건"), contains("22시간 초과"), eq("DEPLOY_REQUEST_DETAIL"), anyMap());
    }

    @Test
    void slaWithinLimitSendsNothing() {
        when(mapper.selectPendingApprovals(200)).thenReturn(List.of(
                new PendingApprovalInternalResponse(12L, "NORMAL", "SUBMITTED", "req1", "요청자",
                        1, NOW.minusHours(10), "여유 건", 1)));

        assertThat(processor.runCycle(NOW)).isZero();
        verify(mapper, never()).claimDispatch(anyString(), anyString());
    }

    @Test
    void templateFromDbIsRendered() {
        when(mapper.selectExpiredContents(7, 200)).thenReturn(List.of(
                new ExpiringContentInternalResponse(7L, "옛 공지", "author1", NOW.minusHours(2))));
        when(mapper.selectExpiryRecipientIds("author1")).thenReturn(List.of("editor1"));
        when(mapper.selectTemplateByCode("CONTENT_EXPIRED")).thenReturn(
                new AlertTemplateInternalResponse("CONTENT_EXPIRED",
                        "[맞춤] ${title}", "본문 ${title} ${expiresAt}", null, null));

        processor.runCycle(NOW);

        verify(mapper).insertNotification(eq("CONTENT_EXPIRED"), anyString(),
                eq("[맞춤] 옛 공지"), contains("본문 옛 공지"), anyString(), anyMap());
    }

    @Test
    void leadDaysParsingAndBucket() {
        assertThat(AlertNotificationProcessor.parseLeadDays("7,1")).containsExactly(1, 7);
        assertThat(AlertNotificationProcessor.parseLeadDays(" 3, 3, x, -1 ")).containsExactly(3);
        assertThat(AlertNotificationProcessor.parseLeadDays("")).containsExactly(1, 7);
        List<Integer> leads = List.of(1, 7);
        assertThat(AlertNotificationProcessor.leadBucket(leads, NOW, NOW.plusDays(8))).isNull();
        assertThat(AlertNotificationProcessor.leadBucket(leads, NOW, NOW.plusDays(3))).isEqualTo(7);
        assertThat(AlertNotificationProcessor.leadBucket(leads, NOW, NOW.plusHours(12))).isEqualTo(1);
        assertThat(AlertNotificationProcessor.leadBucket(leads, NOW, NOW.minusHours(1))).isNull();
    }

    @Test
    void slaPolicyStatus() {
        OffsetDateTime started = NOW.minusHours(45);
        assertThat(ApprovalSlaPolicy.status(NOW, started, "NORMAL", 48, 8, 4))
                .isEqualTo(ApprovalSlaPolicy.STATUS_DUE_SOON);
        assertThat(ApprovalSlaPolicy.status(NOW, NOW.minusHours(49), "NORMAL", 48, 8, 4))
                .isEqualTo(ApprovalSlaPolicy.STATUS_OVERDUE);
        assertThat(ApprovalSlaPolicy.status(NOW, NOW.minusHours(10), "NORMAL", 48, 8, 4))
                .isEqualTo(ApprovalSlaPolicy.STATUS_OK);
        // 긴급 8시간: 임박 구간은 허용 시간 절반(4시간)으로 제한된다.
        assertThat(ApprovalSlaPolicy.status(NOW, NOW.minusHours(3), "URGENT", 48, 8, 24))
                .isEqualTo(ApprovalSlaPolicy.STATUS_OK);
        assertThat(ApprovalSlaPolicy.status(NOW, null, "NORMAL", 48, 8, 4))
                .isEqualTo(ApprovalSlaPolicy.STATUS_NONE);
        // 비정상 설정값은 기본값으로 되돌린다.
        assertThat(ApprovalSlaPolicy.slaHours("NORMAL", 0, -1)).isEqualTo(48);
        assertThat(ApprovalSlaPolicy.slaHours("URGENT", 0, -1)).isEqualTo(8);
    }
}
