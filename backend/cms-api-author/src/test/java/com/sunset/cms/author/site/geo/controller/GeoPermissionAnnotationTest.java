package com.sunset.cms.author.site.geo.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RequestMapping;

/**
 * GEO API 권한 어노테이션 고정 테스트.
 * GEO_SCORE(READ/UPDATE), GEO_CITATION(READ/CREATE/UPDATE/DELETE),
 * GEO_AI(READ/CREATE/UPDATE) 계약이 컨트롤러에 그대로 붙어 있는지 본다.
 * 실제 역할별 허용 범위는 V4 시드가 정한다.
 */
class GeoPermissionAnnotationTest {

    @Test
    void basePathIsAdminGeo() {
        for (Class<?> controller : new Class<?>[]{
                GeoContentController.class, GeoCitationController.class, GeoAiController.class}) {
            RequestMapping mapping = controller.getAnnotation(RequestMapping.class);
            assertThat(mapping.value()).containsExactly("/api/admin/geo");
        }
    }

    @Test
    void contentEndpointsUseGeoScorePermissions() {
        Map<String, String> perms = permissionsOf(GeoContentController.class);
        assertThat(perms).containsEntry("jsonLd", "@perm.has('GEO_SCORE','READ')");
        assertThat(perms).containsEntry("score", "@perm.has('GEO_SCORE','READ')");
        assertThat(perms).containsEntry("evaluate", "@perm.has('GEO_SCORE','UPDATE')");
        assertThat(perms).containsEntry("scoreHistory", "@perm.has('GEO_SCORE','READ')");
        assertThat(perms).containsEntry("scores", "@perm.has('GEO_SCORE','READ')");
        assertThat(perms).containsEntry("publishReadiness", "@perm.has('GEO_SCORE','READ')");
    }

    @Test
    void citationEndpointsUseGeoCitationPermissions() {
        Map<String, String> perms = permissionsOf(GeoCitationController.class);
        assertThat(perms).containsEntry("listQueries", "@perm.has('GEO_CITATION','READ')");
        assertThat(perms).containsEntry("createQuery", "@perm.has('GEO_CITATION','CREATE')");
        assertThat(perms).containsEntry("updateQuery", "@perm.has('GEO_CITATION','UPDATE')");
        assertThat(perms).containsEntry("deleteQuery", "@perm.has('GEO_CITATION','DELETE')");
        assertThat(perms).containsEntry("listRecords", "@perm.has('GEO_CITATION','READ')");
        assertThat(perms).containsEntry("createRecord", "@perm.has('GEO_CITATION','CREATE')");
        assertThat(perms).containsEntry("deleteRecord", "@perm.has('GEO_CITATION','DELETE')");
        assertThat(perms).containsEntry("importCsv", "@perm.has('GEO_CITATION','CREATE')");
        assertThat(perms).containsEntry("dashboard", "@perm.has('GEO_CITATION','READ')");
    }

    @Test
    void aiEndpointsUseGeoAiPermissions() {
        Map<String, String> perms = permissionsOf(GeoAiController.class);
        assertThat(perms).containsEntry("status", "@perm.has('GEO_AI','READ')");
        assertThat(perms).containsEntry("generate", "@perm.has('GEO_AI','CREATE')");
        assertThat(perms).containsEntry("approve", "@perm.has('GEO_AI','UPDATE')");
        assertThat(perms).containsEntry("reject", "@perm.has('GEO_AI','UPDATE')");
        assertThat(perms).containsEntry("generations", "@perm.has('GEO_AI','READ')");
    }

    private Map<String, String> permissionsOf(Class<?> controller) {
        return Arrays.stream(controller.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(PreAuthorize.class))
                .collect(Collectors.toMap(
                        Method::getName,
                        m -> m.getAnnotation(PreAuthorize.class).value()));
    }
}
