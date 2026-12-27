package com.sunset.cms.author.geo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.approvalline.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.dto.request.DeployCheckRequest;
import com.sunset.cms.author.content.deploy.dto.request.DeployCreateRequest;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.content.deploy.service.DeployService;
import com.sunset.cms.author.geo.service.GeoPublishReadinessService.GeoCheckResult;
import com.sunset.cms.author.notification.service.NotificationFacade;
import com.sunset.cms.common.exception.BusinessException;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * 배포 검사가 무조건 PASS가 아니라 GEO 판정 결과를 그대로 반영하고,
 * BLOCK 모드 FAIL이면 배포 신청을 만들지 않는지 검증한다.
 */
class GeoDeployGateTest {

    private final DeployMapper deployMapper = mock(DeployMapper.class);
    private final GeoPublishReadinessService readiness = mock(GeoPublishReadinessService.class);
    private final DeployService deployService = new DeployService(
            deployMapper, mock(ApprovalLineMapper.class),
            mock(NotificationFacade.class), readiness);

    @Test
    void checkMetadataReflectsRealGeoResults() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);
        when(readiness.deployChecks(1L)).thenReturn(List.of(
                new GeoCheckResult("SEO_TITLE", "PASS", null),
                new GeoCheckResult("FINANCIAL_SOURCE", "WARN", "출처가 없습니다.")));

        var result = deployService.checkMetadata(new DeployCheckRequest(List.of(1L)));
        assertThat(result).hasSize(1);
        assertThat(result.get(0).checks()).extracting(c -> c.status())
                .containsExactly("PASS", "WARN");
    }

    @Test
    void createBlockedWhenFinancialCheckFails() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);
        when(readiness.deployChecks(anyLong())).thenReturn(List.of(
                new GeoCheckResult("FINANCIAL_SOURCE", "FAIL", "출처가 없습니다.")));

        assertThatThrownBy(() -> deployService.create(
                "author1", "작성자",
                new DeployCreateRequest("DEPLOY", "NORMAL", null, "발행", List.of(1L))))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("금융 콘텐츠 배포 규칙");
        verify(deployMapper, never()).insertDeployRequestAndReturnId(
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any());
    }
}
