package com.sunset.cms.author.system.setting.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.system.setting.controller.SiteSettingController;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.dto.response.SiteFeatureSettingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import java.lang.reflect.Method;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

/** 사이트 설정 토글 목록·변경·권한 선언 테스트. */
class SiteSettingServiceTest {

    private final SiteConfigMapper mapper = mock(SiteConfigMapper.class);
    private final SiteConfigService siteConfigService = mock(SiteConfigService.class);
    private final SiteSettingService service = new SiteSettingService(mapper, siteConfigService);

    @Test
    void listCoversEveryFeatureWithDefaultEnabled() {
        when(mapper.selectFeatureSettings()).thenReturn(List.of(
                new SiteFeatureSettingInternalResponse(
                        "SEARCH", false, "admin", OffsetDateTime.now())));

        var result = service.list();

        assertThat(result).hasSize(SiteFeature.values().length);
        assertThat(result.stream().filter(row -> row.featureCode().equals("SEARCH"))
                        .findFirst().orElseThrow().enabled())
                .isFalse();
        assertThat(result.stream().filter(row -> row.featureCode().equals("BANNER"))
                        .findFirst().orElseThrow().enabled())
                .isTrue();
        // 모든 토글은 끄면 무엇이 막히는지 설명을 가져야 한다(저장만 되는 토글 금지).
        assertThat(result).allSatisfy(row -> assertThat(row.effect()).isNotBlank());
    }

    @Test
    void updatePersistsAndInvalidatesCache() {
        when(mapper.selectFeatureSettings()).thenReturn(List.of(
                new SiteFeatureSettingInternalResponse(
                        "POPUP", false, "admin", OffsetDateTime.now())));

        var result = service.update("POPUP", false, "admin");

        verify(mapper).upsertFeatureSetting("POPUP", false, "admin");
        verify(siteConfigService).invalidate();
        assertThat(result.enabled()).isFalse();
        assertThat(result.label()).isEqualTo("팝업");
    }

    @Test
    void unknownFeatureCodeIsRejected() {
        assertThatThrownBy(() -> service.update("COMMENT", false, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SITE_FEATURE_UNKNOWN);
    }

    @Test
    void controllerDeclaresSuperAdminSettingPermissions() {
        var expressions = Arrays.stream(SiteSettingController.class.getDeclaredMethods())
                .map(SiteSettingServiceTest::preAuthorizeValue)
                .filter(value -> value != null)
                .toList();
        assertThat(expressions).containsExactlyInAnyOrder(
                "@perm.has('SYSTEM_SITE_SETTING','READ')",
                "@perm.has('SYSTEM_SITE_SETTING','UPDATE')");
    }

    private static String preAuthorizeValue(Method method) {
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        return annotation == null ? null : annotation.value();
    }
}
