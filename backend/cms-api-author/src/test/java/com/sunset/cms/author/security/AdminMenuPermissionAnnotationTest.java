package com.sunset.cms.author.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.assets.category.controller.AssetCategoryController;
import com.sunset.cms.author.content.types.controller.ContentTypesController;
import com.sunset.cms.author.stats.assets.controller.AssetStatsController;
import com.sunset.cms.author.stats.content.controller.ContentHitStatsController;
import com.sunset.cms.author.stats.content.controller.ContentStatsController;
import com.sunset.cms.author.stats.contentusage.controller.ContentUsageStatsController;
import com.sunset.cms.author.system.code.controller.CommonCodeController;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

/**
 * 관리자 메뉴(RBAC_ADMIN:READ, SUPER_ADMIN만 노출)와 API 권한 정렬 고정 테스트.
 * 메뉴가 숨겨진 역할이 직접 URL/API 호출로 우회하지 못하도록,
 * 통계·공통코드·콘텐츠 템플릿 쓰기 API가 RBAC_ADMIN을 요구하는지 본다.
 * 실제 역할별 허용 범위는 시드(V1)가 정한다(RBAC_ADMIN은 SUPER_ADMIN만 보유).
 */
class AdminMenuPermissionAnnotationTest {

    @Test
    void statsControllersRequireRbacAdminReadAtClassLevel() {
        for (Class<?> controller : new Class<?>[]{
                ContentStatsController.class,
                ContentUsageStatsController.class,
                AssetStatsController.class}) {
            PreAuthorize preAuthorize = controller.getAnnotation(PreAuthorize.class);
            assertThat(preAuthorize).as(controller.getSimpleName()).isNotNull();
            assertThat(preAuthorize.value()).isEqualTo("@perm.has('RBAC_ADMIN','READ')");
        }
    }

    @Test
    void contentHitStatsRequireRbacAdminRead() {
        assertThat(permissionsOf(ContentHitStatsController.class))
                .containsEntry("daily", "@perm.has('RBAC_ADMIN','READ')");
    }

    @Test
    void contentTypeWritesRequireRbacAdminButReadsStayContentRead() {
        // 조회는 콘텐츠 작성 화면의 유형 선택·템플릿 불러오기 소비자 때문에 CONTENT READ 유지.
        Map<String, String> perms = permissionsOf(ContentTypesController.class);
        assertThat(perms).containsEntry("list", "@perm.has('CONTENT','READ')");
        assertThat(perms).containsEntry("findById", "@perm.has('CONTENT','READ')");
        assertThat(perms).containsEntry("create", "@perm.has('RBAC_ADMIN','CREATE')");
        assertThat(perms).containsEntry("update", "@perm.has('RBAC_ADMIN','UPDATE')");
        assertThat(perms).containsEntry("deleteDraft", "@perm.has('RBAC_ADMIN','DELETE')");
    }

    @Test
    void commonCodeEndpointsRequireRbacAdmin() {
        Map<String, String> perms = permissionsOf(CommonCodeController.class);
        assertThat(perms).containsEntry("listGroups", "@perm.has('RBAC_ADMIN','READ')");
        assertThat(perms).containsEntry("getGroup", "@perm.has('RBAC_ADMIN','READ')");
        assertThat(perms).containsEntry("getGroupByKey", "@perm.has('RBAC_ADMIN','READ')");
        assertThat(perms).containsEntry("createGroup", "@perm.has('RBAC_ADMIN','CREATE')");
        assertThat(perms).containsEntry("patchGroup", "@perm.has('RBAC_ADMIN','UPDATE')");
        assertThat(perms).containsEntry("reorderGroups", "@perm.has('RBAC_ADMIN','UPDATE')");
        assertThat(perms).containsEntry("listChildren", "@perm.has('RBAC_ADMIN','READ')");
        assertThat(perms).containsEntry("getItem", "@perm.has('RBAC_ADMIN','READ')");
        assertThat(perms).containsEntry("createItem", "@perm.has('RBAC_ADMIN','CREATE')");
        assertThat(perms).containsEntry("patchItem", "@perm.has('RBAC_ADMIN','UPDATE')");
        assertThat(perms).containsEntry("reorderItems", "@perm.has('RBAC_ADMIN','UPDATE')");
        assertThat(perms).containsEntry("tree", "@perm.has('RBAC_ADMIN','READ')");
        assertThat(perms.values()).allMatch(v -> v.contains("'RBAC_ADMIN'"));
    }

    @Test
    void assetCategoryReadsAllowAssetListForListScreenFilter() {
        // 자산 목록·상세 화면의 분류 필터/선택 소비자 때문에 조회 OR 조건을 유지한다.
        Map<String, String> perms = permissionsOf(AssetCategoryController.class);
        String read = "@perm.has('ASSET_CATEGORY','READ') or @perm.has('ASSET_LIST','READ')";
        assertThat(perms).containsEntry("list", read);
        assertThat(perms).containsEntry("get", read);
        assertThat(perms).containsEntry("create", "@perm.has('ASSET_CATEGORY','CREATE')");
        assertThat(perms).containsEntry("update", "@perm.has('ASSET_CATEGORY','UPDATE')");
        assertThat(perms).containsEntry("delete", "@perm.has('ASSET_CATEGORY','DELETE')");
    }

    private Map<String, String> permissionsOf(Class<?> controller) {
        return Arrays.stream(controller.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(PreAuthorize.class))
                .collect(Collectors.toMap(
                        Method::getName,
                        m -> m.getAnnotation(PreAuthorize.class).value()));
    }
}
