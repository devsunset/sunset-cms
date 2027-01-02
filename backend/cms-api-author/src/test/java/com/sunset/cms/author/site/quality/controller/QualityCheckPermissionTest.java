package com.sunset.cms.author.site.quality.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

/** 메뉴·라우트 게이트와 같은 SITE_QUALITY_CHECK 코드로 API 권한이 통일됐는지 고정한다. */
class QualityCheckPermissionTest {

    @Test
    void endpointsUseSiteQualityCheckCode() {
        Map<String, String> perms = Arrays.stream(QualityCheckController.class.getDeclaredMethods())
                .filter(method -> method.getAnnotation(PreAuthorize.class) != null)
                .collect(Collectors.toMap(
                        Method::getName,
                        method -> method.getAnnotation(PreAuthorize.class).value()));
        assertThat(perms)
                .containsEntry("latestLinkCheck", "@perm.has('SITE_QUALITY_CHECK','READ')")
                .containsEntry("runLinkCheck", "@perm.has('SITE_QUALITY_CHECK','UPDATE')")
                .containsEntry("latestAccessibility", "@perm.has('SITE_QUALITY_CHECK','READ')")
                .containsEntry("runAccessibility", "@perm.has('SITE_QUALITY_CHECK','UPDATE')");
    }
}
