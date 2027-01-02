package com.sunset.cms.author.site.consent.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.consent.controller.ConsentAdminController;
import com.sunset.cms.author.site.consent.dto.request.PrivacyPolicyUpdateRequest;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.siteconfig.dto.response.ConsentRecordInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.ConsentStatsInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import java.lang.reflect.Method;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

/** 처리방침 저장·동의 기록 조회·집계 테스트. */
class ConsentAdminServiceTest {

    private final SiteConfigMapper mapper = mock(SiteConfigMapper.class);
    private final SiteConfigService siteConfigService = mock(SiteConfigService.class);
    private final ConsentAdminService service = new ConsentAdminService(mapper, siteConfigService);

    @Test
    void updatePolicyTrimsAndInvalidatesCache() {
        when(mapper.selectPrivacyPolicy()).thenReturn(new PrivacyPolicyInternalResponse(
                2, "개인정보 처리방침", "본문", "배너 문구", LocalDate.of(2027, 1, 2), true,
                "admin", OffsetDateTime.now()));

        var result = service.updatePolicy(new PrivacyPolicyUpdateRequest(
                " 개인정보 처리방침 ", " 본문 ", " 배너 문구 ", LocalDate.of(2027, 1, 2), true),
                "admin");

        verify(mapper).upsertPrivacyPolicy(
                "개인정보 처리방침", "본문", "배너 문구", LocalDate.of(2027, 1, 2), true, "admin");
        verify(siteConfigService).invalidate();
        assertThat(result.version()).isEqualTo(2);
    }

    @Test
    void recordsMaskHashesAndClampPaging() {
        when(mapper.selectConsentRecords("GRANT", 100, 0)).thenReturn(List.of(
                new ConsentRecordInternalResponse(
                        1L, "abcdef0123456789abcdef", "GRANT", 2,
                        "0123456789abcdef0123", "Mozilla/5.0", OffsetDateTime.now())));
        when(mapper.countConsentRecords("GRANT")).thenReturn(1L);

        var result = service.records("grant", 0, 500);

        assertThat(result.total()).isEqualTo(1L);
        assertThat(result.size()).isEqualTo(100);
        assertThat(result.items().get(0).visitorKeyHashPrefix()).isEqualTo("abcdef012345");
        assertThat(result.items().get(0).ipHashPrefix()).isEqualTo("0123456789ab");
    }

    @Test
    void unknownActionIsRejected() {
        assertThatThrownBy(() -> service.records("MAYBE", 0, 20))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void statsComputeConsentRate() {
        when(mapper.selectConsentStats())
                .thenReturn(new ConsentStatsInternalResponse(30, 10, 5, 45));

        var result = service.stats();

        assertThat(result.consentRate()).isEqualTo(0.75);
        assertThat(result.withdrawCount()).isEqualTo(5);
    }

    @Test
    void statsRateIsNullWithoutDecisions() {
        when(mapper.selectConsentStats())
                .thenReturn(new ConsentStatsInternalResponse(0, 0, 0, 0));

        assertThat(service.stats().consentRate()).isNull();
    }

    @Test
    void controllerDeclaresConsentPermissions() {
        var expressions = Arrays.stream(ConsentAdminController.class.getDeclaredMethods())
                .map(ConsentAdminServiceTest::preAuthorizeValue)
                .filter(value -> value != null)
                .toList();
        assertThat(expressions).contains(
                "@perm.has('SITE_CONSENT','READ')",
                "@perm.has('SITE_CONSENT','UPDATE')");
    }

    private static String preAuthorizeValue(Method method) {
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        return annotation == null ? null : annotation.value();
    }
}
