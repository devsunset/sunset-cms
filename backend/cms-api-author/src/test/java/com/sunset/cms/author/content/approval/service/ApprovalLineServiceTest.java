package com.sunset.cms.author.content.approval.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.approval.dto.request.ApprovalLineMePutRequest;
import com.sunset.cms.author.content.approval.dto.request.ApprovalLineStageWriteRequest;
import com.sunset.cms.author.content.approval.dto.response.ApprovalLineMeResponse;
import com.sunset.cms.author.content.approval.dto.response.ApprovalLineStageApproverFlatInternalResponse;
import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.approval.ApprovalPolicyProperties;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

/**
 * 자기 승인 방지(기본 ON)와 결재 라인 저장의 정합 테스트.
 *
 * <p>최고 관리자도 본인을 결재자로 지정할 수 없어야 한다. 본인만 결재자인 라인은
 * 승인 단계에서 AUTH-008로 막혀 발행이 진행되지 않기 때문이다. 정책을 끈
 * 단일 관리자 운영에서는 본인 지정이 허용된다.</p>
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ApprovalLineServiceTest {

    private static final String ADMIN = "admin";

    @Mock
    private ApprovalLineMapper approvalLineMapper;

    private ApprovalLineService newService(boolean preventSelfApproval) {
        ApprovalPolicyProperties properties = new ApprovalPolicyProperties();
        properties.setPreventSelfApproval(preventSelfApproval);
        return new ApprovalLineService(approvalLineMapper, new SelfApprovalGuard(properties));
    }

    private static Authentication superAdminAuth() {
        UserPrincipal principal =
                new UserPrincipal(ADMIN, "관리자", "ROLE_SUPER_ADMIN", "SUPER_ADMIN", false);
        return new UsernamePasswordAuthenticationToken(principal, null, List.of());
    }

    private static ApprovalLineMePutRequest selfOnlyLine() {
        return new ApprovalLineMePutRequest(List.of(
                new ApprovalLineStageWriteRequest(1, "ANY", List.of(ADMIN))));
    }

    @Test
    void superAdminCannotSetSelfAsApproverWhenPreventionOn() {
        assertThatThrownBy(() -> newService(true).putMe(selfOnlyLine(), superAdminAuth()))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.INVALID_INPUT);
                    assertThat(e.getMessage()).contains("본인을 결재자로 지정할 수 없습니다")
                            .contains("CMS_APPROVAL_PREVENT_SELF_APPROVAL=false");
                });

        verify(approvalLineMapper, never()).deleteStagesByLineId(anyLong());
        verify(approvalLineMapper, never()).insertStageApprover(anyLong(), anyString(), anyInt());
    }

    @Test
    void superAdminCanSetSelfAsApproverWhenPreventionOff() {
        when(approvalLineMapper.countUsersByIds(List.of(ADMIN))).thenReturn(1L);
        when(approvalLineMapper.selectUserDefaultLineId(ADMIN)).thenReturn(50L);
        doAnswer(invocation -> {
            Map<String, Object> holder = invocation.getArgument(3);
            holder.put("id", 501L);
            return null;
        }).when(approvalLineMapper).insertStageAndReturnId(eq(50L), eq(1), eq("ANY"), any());
        when(approvalLineMapper.selectUserDefaultLineFlat(ADMIN)).thenReturn(List.of(
                new ApprovalLineStageApproverFlatInternalResponse(50L, 501L, 1, "ANY", ADMIN, ADMIN, "관리자", 0)));

        ApprovalLineMeResponse response = newService(false).putMe(selfOnlyLine(), superAdminAuth());

        assertThat(response.stages()).hasSize(1);
        assertThat(response.stages().get(0).approvers().get(0).userId()).isEqualTo(ADMIN);
        verify(approvalLineMapper).insertStageApprover(501L, ADMIN, 0);
    }

    @Test
    void otherApproverCanBeSetWhenPreventionOn() {
        when(approvalLineMapper.countUsersByIds(List.of("approver1"))).thenReturn(1L);
        when(approvalLineMapper.selectUserDefaultLineId(ADMIN)).thenReturn(50L);
        doAnswer(invocation -> {
            Map<String, Object> holder = invocation.getArgument(3);
            holder.put("id", 501L);
            return null;
        }).when(approvalLineMapper).insertStageAndReturnId(eq(50L), eq(1), eq("ANY"), any());
        when(approvalLineMapper.selectUserDefaultLineFlat(ADMIN)).thenReturn(List.of(
                new ApprovalLineStageApproverFlatInternalResponse(
                        50L, 501L, 1, "ANY", "approver1", "approver1", "결재자1", 0)));

        ApprovalLineMeResponse response = newService(true).putMe(
                new ApprovalLineMePutRequest(List.of(
                        new ApprovalLineStageWriteRequest(1, "ANY", List.of("approver1")))),
                superAdminAuth());

        assertThat(response.stages().get(0).approvers().get(0).userId()).isEqualTo("approver1");
    }
}
