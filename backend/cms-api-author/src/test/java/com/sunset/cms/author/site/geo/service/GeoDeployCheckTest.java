package com.sunset.cms.author.site.geo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.approval.mapper.ApprovalLineMapper;
import com.sunset.cms.author.content.deploy.dto.request.DeployCheckRequest;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.author.content.deploy.service.DeployService;
import com.sunset.cms.author.site.geo.service.GeoPublishReadinessService.GeoCheckResult;
import com.sunset.cms.author.inbox.notification.service.support.NotificationFacade;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * 배포 검사가 무조건 PASS가 아니라 SEO/GEO 판정 결과를 그대로 반영하는지 검증한다.
 * 검사는 경고까지만 내며 배포를 차단하지 않는다.
 */
class GeoDeployCheckTest {

    private final DeployMapper deployMapper = mock(DeployMapper.class);
    private final GeoPublishReadinessService readiness = mock(GeoPublishReadinessService.class);
    private final DeployService deployService = new DeployService(
            deployMapper, mock(ApprovalLineMapper.class), readiness,
            new com.sunset.cms.author.content.deploy.service.DeployQueueQueryService(deployMapper),
            new com.sunset.cms.author.content.deploy.service.DeployDetailQueryService(deployMapper, new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties())),
            new com.sunset.cms.author.content.deploy.service.DeployDecisionService(deployMapper,
                    new com.sunset.cms.author.content.deploy.service.DeployNotificationService(
                            deployMapper, mock(NotificationFacade.class)), new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties())),
            new com.sunset.cms.author.content.deploy.service.DeployNotificationService(
                    deployMapper, mock(NotificationFacade.class)),
            new com.sunset.cms.author.content.deploy.service.DeployApprovalLineService(
                    deployMapper, mock(ApprovalLineMapper.class)),
            new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties()));

    @Test
    void checkMetadataReflectsRealGeoResults() {
        when(deployMapper.countContentIds(anyList())).thenReturn(1L);
        when(readiness.deployChecks(1L)).thenReturn(List.of(
                new GeoCheckResult("SEO_TITLE", "PASS", null),
                new GeoCheckResult("GEO_TARGET", "WARN", "AI 요약이 없습니다.")));

        var result = deployService.checkMetadata(new DeployCheckRequest(List.of(1L)));
        assertThat(result).hasSize(1);
        assertThat(result.get(0).checks()).extracting(c -> c.status())
                .containsExactly("PASS", "WARN");
    }
}
