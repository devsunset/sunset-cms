package com.sunset.cms.author.content.deploy.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.approval.dto.response.ApprovalLineStageApproverFlatInternalResponse;
import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.dto.request.DeployCreateRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployCreateResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService.GeoCheckResult;
import com.sunset.cms.author.inbox.notification.service.support.NotificationFacade;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

/**
 * 배포 요청 상신(create)과 예약 배포 판정 특성 테스트.
 *
 * <p>개편 전 현재 동작을 고정하는 특성(characterization) 테스트이다. 고정하는 규칙 요약:
 * 예약 유형(SCHEDULE_DEPLOY/SCHEDULE_CANCEL)은 예약 시각이 필수이고 비예약 유형은 예약 시각을
 * 지정할 수 없으며, 발행 취소(CANCEL/SCHEDULE_CANCEL)는 발행(PUBLISHED) 상태 콘텐츠만 대상으로 하고,
 * 요청자의 기본 결재 라인이 없거나 결재자가 빈 단계가 있으면 상신할 수 없으며, 상신 성공 시
 * 상태는 SUBMITTED이고 단계/결재자/기본 검사 결과가 함께 적재된다.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DeployServiceCreateScheduleTest {

    private static final String ACTOR = "author1";
    private static final long NEW_REQUEST_ID = 100L;

    @Mock
    private DeployMapper deployMapper;

    @Mock
    private ApprovalLineMapper approvalLineMapper;

    @Mock
    private NotificationFacade notificationFacade;

    @Mock
    private GeoPublishReadinessService geoPublishReadinessService;

    private DeployService deployService;

    @BeforeEach
    void setUp() {
        deployService = newDeployService(true);
    }

    private DeployService newDeployService(boolean preventSelfApproval) {
        com.sunset.cms.infra.approval.ApprovalPolicyProperties properties =
                new com.sunset.cms.infra.approval.ApprovalPolicyProperties();
        properties.setPreventSelfApproval(preventSelfApproval);
        return new DeployService(deployMapper, approvalLineMapper, geoPublishReadinessService, new DeployQueueQueryService(deployMapper), new DeployDetailQueryService(deployMapper, new com.sunset.cms.infra.approval.SelfApprovalGuard(properties)), new DeployDecisionService(deployMapper, new DeployNotificationService(deployMapper, notificationFacade), new com.sunset.cms.infra.approval.SelfApprovalGuard(properties)), new DeployNotificationService(deployMapper, notificationFacade), new DeployApprovalLineService(deployMapper, approvalLineMapper), new com.sunset.cms.infra.approval.SelfApprovalGuard(properties));
    }

    /** 상신 성공 경로 공통 스텁: 콘텐츠 존재, 2단계 결재 라인(1단계 ANY 1명, 2단계 ALL 2명), ID 발급. */
    private void stubCreateSuccess(long existingContentCount) {
        when(deployMapper.countContentIds(anyList())).thenReturn(existingContentCount);
        when(approvalLineMapper.selectUserDefaultLineFlat(ACTOR)).thenReturn(List.of(
                new ApprovalLineStageApproverFlatInternalResponse(50L, 501L, 1, "ANY", "approver1", "approver1", "결재자1", 0),
                new ApprovalLineStageApproverFlatInternalResponse(50L, 502L, 2, "ALL", "approver2", "approver2", "결재자2", 0),
                new ApprovalLineStageApproverFlatInternalResponse(50L, 502L, 2, "ALL", "approver3", "approver3", "결재자3", 1)));
        doAnswer(invocation -> {
            Map<String, Object> holder = invocation.getArgument(6);
            holder.put("id", NEW_REQUEST_ID);
            return null;
        }).when(deployMapper).insertDeployRequestAndReturnId(
                anyString(), anyString(), anyString(), any(), any(), any(), any());
        doAnswer(invocation -> {
            Map<String, Object> holder = invocation.getArgument(3);
            holder.put("id", 200L + (int) invocation.getArgument(1));
            return null;
        }).when(deployMapper).insertStageAndReturnId(anyLong(), anyInt(), anyString(), any());
        when(deployMapper.selectContentTitleSlugByIds(anyList())).thenReturn(List.of());
        // 배포 검사는 GEO 서비스가 실제 메타데이터로 판정한다. 여기서는 전 항목 PASS로 스텁한다.
        when(geoPublishReadinessService.deployChecks(anyLong())).thenReturn(List.of(
                new GeoCheckResult("SEO_TITLE", "PASS", null),
                new GeoCheckResult("SEO_DESCRIPTION", "PASS", null),
                new GeoCheckResult("KEYWORDS", "PASS", null),
                new GeoCheckResult("GEO_TARGET", "PASS", null)));
        when(deployMapper.selectDeployDetailHeader(NEW_REQUEST_ID)).thenReturn(null);
        when(deployMapper.selectDeployDetailItems(NEW_REQUEST_ID)).thenReturn(List.of());
    }

    @Test
    void createImmediateDeploySubmitsWithStagesApproversAndDefaultChecks() {
        stubCreateSuccess(2L);

        DeployCreateResponse response = deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, "발행 요청", List.of(1L, 2L)));

        assertThat(response.id()).isEqualTo(NEW_REQUEST_ID);
        assertThat(response.status()).isEqualTo("SUBMITTED");
        assertThat(response.requestType()).isEqualTo("DEPLOY");
        assertThat(response.scheduleAt()).isNull();
        assertThat(response.contentIds()).containsExactly(1L, 2L);

        verify(deployMapper, times(2)).insertDeployRequestItem(eq(NEW_REQUEST_ID), anyLong(), anyLong(), any());
        // 검사 코드 4종(SEO/GEO)이 코드별 최악 상태로 합쳐져 적재된다.
        verify(deployMapper, times(4)).insertCheckResult(eq(NEW_REQUEST_ID), anyString(), eq("PASS"), isNull());
        verify(deployMapper).insertStageAndReturnId(eq(NEW_REQUEST_ID), eq(1), eq("ANY"), anyMap());
        verify(deployMapper).insertStageAndReturnId(eq(NEW_REQUEST_ID), eq(2), eq("ALL"), anyMap());
        verify(deployMapper, times(3)).insertStageApprover(anyLong(), anyString(), anyInt());

        ArgumentCaptor<NotificationSendRequest> captor = ArgumentCaptor.forClass(NotificationSendRequest.class);
        verify(notificationFacade, times(2)).sendInApp(captor.capture());
        assertThat(captor.getAllValues().get(0).type()).isEqualTo("DEPLOY_REQUEST_SUBMITTED");
        assertThat(captor.getAllValues().get(0).receiverUserIds()).containsExactly(ACTOR);
        assertThat(captor.getAllValues().get(1).type()).isEqualTo("DEPLOY_REQUEST_ACTION_REQUIRED");
        assertThat(captor.getAllValues().get(1).receiverUserIds()).containsExactly("approver1");
    }

    @Test
    void createScheduleDeployWithScheduleAtIsAccepted() {
        stubCreateSuccess(1L);
        OffsetDateTime scheduleAt = OffsetDateTime.now().plusDays(1);

        DeployCreateResponse response = deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("SCHEDULE_DEPLOY", "NORMAL", scheduleAt, null, List.of(1L)));

        assertThat(response.status()).isEqualTo("SUBMITTED");
        assertThat(response.requestType()).isEqualTo("SCHEDULE_DEPLOY");
        assertThat(response.scheduleAt()).isEqualTo(scheduleAt);
    }

    @Test
    void createScheduleDeployWithoutScheduleAtIsRejected() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("SCHEDULE_DEPLOY", "NORMAL", null, null, List.of(1L))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void createImmediateDeployWithScheduleAtIsRejected() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", OffsetDateTime.now().plusHours(1), null, List.of(1L))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void createCancelForNonPublishedContentIsRejected() {
        when(deployMapper.countContentIds(anyList())).thenReturn(2L);
        // 대상 2건 중 1건만 PUBLISHED이면 발행 취소 상신 불가.
        when(deployMapper.selectPublishedContentIdsAmong(anyList())).thenReturn(List.of(1L));

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("CANCEL", "NORMAL", null, null, List.of(1L, 2L))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void createWithoutApprovalLineIsRejected() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);
        when(approvalLineMapper.selectUserDefaultLineFlat(ACTOR)).thenReturn(List.of());

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of(1L))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void createWithSelfOnlyApprovalLineIsRejectedWithGuidance() {
        // 부트스트랩 단일 관리자 기본 라인(본인만 결재자): 승인 단계에서 막히는
        // 신청을 만들지 않고, 신청 시점에 해결 방법을 안내한다.
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);
        when(approvalLineMapper.selectUserDefaultLineFlat(ACTOR)).thenReturn(List.of(
                new ApprovalLineStageApproverFlatInternalResponse(50L, 501L, 1, "ANY", ACTOR, ACTOR, "작성자", 0)));

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of(1L))))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
                    assertThat(e.getMessage()).contains("본인 외 승인자")
                            .contains("CMS_APPROVAL_PREVENT_SELF_APPROVAL=false");
                });

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void createWithAllRuleStageIncludingSelfIsRejected() {
        // ALL 단계에 본인이 포함되면 본인 승인 없이는 단계를 완료할 수 없다.
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);
        when(approvalLineMapper.selectUserDefaultLineFlat(ACTOR)).thenReturn(List.of(
                new ApprovalLineStageApproverFlatInternalResponse(50L, 501L, 1, "ALL", ACTOR, ACTOR, "작성자", 0),
                new ApprovalLineStageApproverFlatInternalResponse(50L, 501L, 1, "ALL", "approver1", "approver1", "결재자1", 1)));

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of(1L))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED));

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void createWithSelfOnlyLineIsAllowedWhenSelfApprovalPreventionOff() {
        stubCreateSuccess(1L);
        when(approvalLineMapper.selectUserDefaultLineFlat(ACTOR)).thenReturn(List.of(
                new ApprovalLineStageApproverFlatInternalResponse(50L, 501L, 1, "ANY", ACTOR, ACTOR, "작성자", 0)));

        DeployCreateResponse response = newDeployService(false).create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of(1L)));

        assertThat(response.status()).isEqualTo("SUBMITTED");
    }

    @Test
    void createWithEmptyContentIdsIsRejectedBeforeAnyLookup() {
        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of())))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verifyNoInteractions(deployMapper, approvalLineMapper, notificationFacade);
    }

    @Test
    void createNormalizesDuplicateAndInvalidContentIds() {
        stubCreateSuccess(1L);

        DeployCreateResponse response = deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of(1L, 1L, 0L, -5L)));

        assertThat(response.contentIds()).containsExactly(1L);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Long>> captor = ArgumentCaptor.forClass(List.class);
        verify(deployMapper).countContentIds(captor.capture());
        assertThat(captor.getValue()).containsExactly(1L);
    }

    @Test
    void createWithMissingContentIsRejected() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);

        assertThatThrownBy(() -> deployService.create(ACTOR, "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, null, List.of(1L, 999L))))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                any(), any(), any(), any(), any(), any(), any());
    }
}
