package com.sunset.cms.author.content.deploy.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.dto.response.DeployActorApproverInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployDetailHeaderInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStageApproverStatsInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStatusInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService.GeoCheckResult;
import com.sunset.cms.author.inbox.notification.service.support.NotificationFacade;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

/**
 * 결재(배포 요청 승인/반려/취소) 상태 전이 특성 테스트.
 *
 * <p>개편 전 현재 동작을 고정하는 특성(characterization) 테스트이다. 기대 동작을 새로 정의하지 않으며,
 * 규칙을 의도적으로 바꿀 때는 이 테스트도 함께 갱신해야 한다. 스프링 컨텍스트 없이 매퍼/알림을
 * Mockito로 대체해 {@link DeployService}의 전이 판정만 검증한다.
 *
 * <p>고정하는 규칙 요약: 진행 상태는 SUBMITTED/IN_REVIEW뿐이며, 현재 단계 결재자만 승인/반려할 수 있고,
 * 단계 규칙 ANY는 승인 1건, ALL은 전원 승인 시 단계가 완료되며, 마지막 단계 완료 시 요청이 APPROVED,
 * 반려 시 즉시 REJECTED, 취소는 요청자만 진행 중에 가능하다.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DeployServiceApprovalTest {

    private static final long REQUEST_ID = 10L;
    private static final long STAGE_ID = 100L;
    private static final long APPROVER_ROW_ID = 1000L;
    private static final String REQUESTER = "requester1";
    private static final String APPROVER = "approver1";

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
        deployService = new DeployService(deployMapper, approvalLineMapper, geoPublishReadinessService, new DeployQueueQueryService(deployMapper), new DeployDetailQueryService(deployMapper, new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties())), new DeployDecisionService(deployMapper, new DeployNotificationService(deployMapper, notificationFacade), new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties())), new DeployNotificationService(deployMapper, notificationFacade), new DeployApprovalLineService(deployMapper, approvalLineMapper), new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties()));
    }

    private void stubLockedRequest(String status, int currentStageNo) {
        when(deployMapper.selectStatusForUpdate(REQUEST_ID))
                .thenReturn(new DeployStatusInternalResponse(REQUEST_ID, status, REQUESTER, currentStageNo));
    }

    private void stubCurrentApprover(String rule) {
        when(deployMapper.selectCurrentStageActorApprover(REQUEST_ID, APPROVER))
                .thenReturn(new DeployActorApproverInternalResponse(APPROVER_ROW_ID, STAGE_ID, 1, rule));
        when(deployMapper.updateApproverDecision(anyLong(), anyString(), anyString())).thenReturn(1);
    }

    private void stubStageStats(int total, int approve, int reject, int none) {
        when(deployMapper.selectStageApproverStats(STAGE_ID))
                .thenReturn(new DeployStageApproverStatsInternalResponse(total, approve, reject, none));
    }

    @Test
    void approveFinalStageAnyRuleApprovesWholeRequest() {
        stubLockedRequest("SUBMITTED", 1);
        stubCurrentApprover("ANY");
        stubStageStats(3, 1, 0, 2);
        when(deployMapper.selectMaxStageNo(REQUEST_ID)).thenReturn(1);
        when(deployMapper.selectDeployDetailHeader(REQUEST_ID)).thenReturn(null);
        when(deployMapper.selectDeployDetailItems(REQUEST_ID)).thenReturn(List.of());

        deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "승인합니다");

        verify(deployMapper).updateApproverDecision(APPROVER_ROW_ID, "APPROVE", "승인합니다");
        verify(deployMapper).updateStageCountsAndStatus(STAGE_ID, 1, 0, "APPROVED");
        verify(deployMapper).updateDeployRequestAfterDecision(REQUEST_ID, "APPROVED", null);

        ArgumentCaptor<NotificationSendRequest> captor = ArgumentCaptor.forClass(NotificationSendRequest.class);
        verify(notificationFacade, times(1)).sendInApp(captor.capture());
        assertThat(captor.getValue().type()).isEqualTo("APPROVAL_APPROVED");
        assertThat(captor.getValue().receiverUserIds()).containsExactly(REQUESTER);
    }

    @Test
    void approveNonFinalStageMovesRequestToNextStageInReview() {
        stubLockedRequest("IN_REVIEW", 1);
        stubCurrentApprover("ALL");
        stubStageStats(2, 2, 0, 0);
        when(deployMapper.selectMaxStageNo(REQUEST_ID)).thenReturn(2);
        when(deployMapper.selectDeployDetailHeader(REQUEST_ID)).thenReturn(new DeployDetailHeaderInternalResponse(
                REQUEST_ID, "DEPLOY", "NORMAL", "IN_REVIEW", REQUESTER, "요청자", null, null, "메시지", 1, 50L));
        when(deployMapper.selectDeployDetailItems(REQUEST_ID)).thenReturn(List.of());
        when(deployMapper.selectStageApproverUserIds(REQUEST_ID, 2)).thenReturn(List.of("approver2"));

        deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "승인");

        verify(deployMapper).updateStageCountsAndStatus(STAGE_ID, 2, 0, "APPROVED");
        verify(deployMapper).updateDeployRequestAfterDecision(REQUEST_ID, "IN_REVIEW", 2);

        ArgumentCaptor<NotificationSendRequest> captor = ArgumentCaptor.forClass(NotificationSendRequest.class);
        verify(notificationFacade, times(1)).sendInApp(captor.capture());
        assertThat(captor.getValue().type()).isEqualTo("DEPLOY_REQUEST_ACTION_REQUIRED");
        assertThat(captor.getValue().receiverUserIds()).containsExactly("approver2");
    }

    @Test
    void approveAllRuleIncompleteKeepsStagePendingAndMovesSubmittedToInReview() {
        stubLockedRequest("SUBMITTED", 1);
        stubCurrentApprover("ALL");
        stubStageStats(3, 1, 0, 2);

        deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "승인");

        verify(deployMapper).updateStageCountsAndStatus(STAGE_ID, 1, 0, "PENDING");
        verify(deployMapper).updateDeployRequestAfterDecision(REQUEST_ID, "IN_REVIEW", null);
        verify(deployMapper, never()).selectMaxStageNo(anyLong());
        verify(notificationFacade, never()).sendInApp(any());
    }

    @Test
    void approveWithRejectPresentNeverCompletesStageEvenForAnyRule() {
        // isStageApprovedComplete: 반려가 1건이라도 있으면 ANY 규칙이어도 단계 완료로 보지 않는다.
        stubLockedRequest("IN_REVIEW", 1);
        stubCurrentApprover("ANY");
        stubStageStats(3, 2, 1, 0);

        deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "승인");

        verify(deployMapper).updateStageCountsAndStatus(STAGE_ID, 2, 1, "PENDING");
        verify(deployMapper, never()).updateDeployRequestAfterDecision(anyLong(), anyString(), any());
    }

    @Test
    void approveByNonApproverIsDenied() {
        stubLockedRequest("SUBMITTED", 1);
        when(deployMapper.selectCurrentStageActorApprover(REQUEST_ID, "outsider")).thenReturn(null);

        assertThatThrownBy(() -> deployService.approveDeployRequest("outsider", "외부인", REQUEST_ID, "승인"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCESS_DENIED));

        verify(deployMapper, never()).updateApproverDecision(anyLong(), anyString(), anyString());
        verify(notificationFacade, never()).sendInApp(any());
    }

    @Test
    void approveTerminalStateRequestIsRejected() {
        for (String terminal : List.of("APPROVED", "REJECTED", "CANCELLED")) {
            stubLockedRequest(terminal, 1);

            assertThatThrownBy(() -> deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "승인"))
                    .isInstanceOfSatisfying(BusinessException.class,
                            e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));
        }
        verify(deployMapper, never()).updateApproverDecision(anyLong(), anyString(), anyString());
    }

    @Test
    void approveBlankCommentIsRejectedBeforeAnyLookup() {
        assertThatThrownBy(() -> deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "  "))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).selectStatusForUpdate(anyLong());
    }

    @Test
    void approveAlreadyDecidedApproverRowIsRejected() {
        stubLockedRequest("IN_REVIEW", 1);
        when(deployMapper.selectCurrentStageActorApprover(REQUEST_ID, APPROVER))
                .thenReturn(new DeployActorApproverInternalResponse(APPROVER_ROW_ID, STAGE_ID, 1, "ANY"));
        when(deployMapper.updateApproverDecision(anyLong(), anyString(), anyString())).thenReturn(0);

        assertThatThrownBy(() -> deployService.approveDeployRequest(APPROVER, "결재자", REQUEST_ID, "승인"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).updateDeployRequestAfterDecision(anyLong(), anyString(), any());
    }

    @Test
    void rejectMovesStageAndRequestToRejectedImmediately() {
        stubLockedRequest("IN_REVIEW", 1);
        stubCurrentApprover("ALL");
        stubStageStats(3, 1, 1, 1);
        when(deployMapper.selectDeployDetailHeader(REQUEST_ID)).thenReturn(null);
        when(deployMapper.selectDeployDetailItems(REQUEST_ID)).thenReturn(List.of());

        deployService.rejectDeployRequest(APPROVER, "결재자", REQUEST_ID, "보완 필요");

        verify(deployMapper).updateApproverDecision(APPROVER_ROW_ID, "REJECT", "보완 필요");
        verify(deployMapper).updateStageCountsAndStatus(STAGE_ID, 1, 1, "REJECTED");
        verify(deployMapper).updateDeployRequestAfterDecision(REQUEST_ID, "REJECTED", null);

        ArgumentCaptor<NotificationSendRequest> captor = ArgumentCaptor.forClass(NotificationSendRequest.class);
        verify(notificationFacade, times(1)).sendInApp(captor.capture());
        assertThat(captor.getValue().type()).isEqualTo("APPROVAL_REJECTED");
        assertThat(captor.getValue().receiverUserIds()).containsExactly(REQUESTER);
    }

    @Test
    void rejectByNonApproverIsDeniedAndTerminalStateCannotBeRejected() {
        stubLockedRequest("SUBMITTED", 1);
        when(deployMapper.selectCurrentStageActorApprover(REQUEST_ID, "outsider")).thenReturn(null);

        assertThatThrownBy(() -> deployService.rejectDeployRequest("outsider", "외부인", REQUEST_ID, "반려"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCESS_DENIED));

        stubLockedRequest("APPROVED", 1);
        assertThatThrownBy(() -> deployService.rejectDeployRequest(APPROVER, "결재자", REQUEST_ID, "반려"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).updateApproverDecision(anyLong(), anyString(), anyString());
    }

    @Test
    void cancelByRequesterInProgressCancelsAndNotifiesApprovers() {
        stubLockedRequest("IN_REVIEW", 1);
        when(deployMapper.cancelByRequester(REQUEST_ID, REQUESTER)).thenReturn(1);
        when(deployMapper.selectCurrentStageApproverIds(REQUEST_ID)).thenReturn(List.of(APPROVER));
        when(deployMapper.selectDeployDetailHeader(REQUEST_ID)).thenReturn(null);
        when(deployMapper.selectDeployDetailItems(REQUEST_ID)).thenReturn(List.of());

        deployService.cancelMyRequest(REQUESTER, "요청자", REQUEST_ID, "일정 변경");

        verify(deployMapper).cancelByRequester(REQUEST_ID, REQUESTER);
        ArgumentCaptor<NotificationSendRequest> captor = ArgumentCaptor.forClass(NotificationSendRequest.class);
        verify(notificationFacade, times(2)).sendInApp(captor.capture());
        assertThat(captor.getAllValues())
                .extracting(NotificationSendRequest::type)
                .containsOnly("DEPLOY_REQUEST_CANCELLED");
        assertThat(captor.getAllValues().get(0).receiverUserIds()).containsExactly(REQUESTER);
        assertThat(captor.getAllValues().get(1).receiverUserIds()).containsExactly(APPROVER);
    }

    @Test
    void cancelByNonRequesterIsDenied() {
        stubLockedRequest("SUBMITTED", 1);

        assertThatThrownBy(() -> deployService.cancelMyRequest("someoneElse", "타인", REQUEST_ID, "취소"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCESS_DENIED));

        verify(deployMapper, never()).cancelByRequester(anyLong(), anyString());
    }

    @Test
    void cancelApprovedRequestIsRejected() {
        stubLockedRequest("APPROVED", 1);

        assertThatThrownBy(() -> deployService.cancelMyRequest(REQUESTER, "요청자", REQUEST_ID, "취소"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT));

        verify(deployMapper, never()).cancelByRequester(anyLong(), anyString());
    }
}
