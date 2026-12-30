package com.sunset.cms.author.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.asset.category.controller.AssetCategoryController;
import com.sunset.cms.author.asset.asset.controller.AssetController;
import com.sunset.cms.author.asset.asset.controller.AssetMetadataSchemaController;
import com.sunset.cms.author.content.deploy.controller.DeployController;
import com.sunset.cms.author.content.type.controller.ContentTypesController;
import com.sunset.cms.author.log.export.controller.NotificationTemplateExportController;
import com.sunset.cms.author.site.author.controller.AuthorController;
import com.sunset.cms.author.site.banner.controller.BannerController;
import com.sunset.cms.author.site.cache.controller.PublishCacheAdminController;
import com.sunset.cms.author.site.css.controller.CssThemeController;
import com.sunset.cms.author.site.popup.controller.PopupController;
import com.sunset.cms.author.site.post.controller.PostController;
import com.sunset.cms.author.site.search.controller.SearchAdminController;
import com.sunset.cms.author.site.tag.controller.TagController;
import com.sunset.cms.author.stat.asset.controller.AssetStatsController;
import com.sunset.cms.author.stat.content.controller.ContentHitStatsController;
import com.sunset.cms.author.stat.content.controller.ContentStatsController;
import com.sunset.cms.author.stat.usage.controller.ContentUsageStatsController;
import com.sunset.cms.author.system.code.controller.CommonCodeController;
import com.sunset.cms.author.system.rbac.controller.RbacAdminController;
import com.sunset.cms.author.system.template.controller.NotificationTemplateAdminController;
import com.sunset.cms.author.system.user.controller.AdminUserController;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

/**
 * 메뉴·라우트 게이트·버튼·API 권한 코드 통일 고정 테스트.
 *
 * <p>실무 메뉴는 전용 권한 코드(STATS, CONTENT_TEMPLATE, SITE_POST 등)를 쓰고
 * 권한 부여 메뉴(/admin/system/rbac/menus, 매트릭스)에서 역할별로 위임·회수한다.
 * RBAC_ADMIN은 권한 관리 메뉴 전용이며, 실무 API가 RBAC_ADMIN이나
 * {@code @perm.isSuperAdmin()} 하드코딩으로 돌아가면 위임이 다시 막히므로 여기서 고정한다.
 * 실제 역할별 기본 허용 범위는 시드(V1+V9)가 정한다.
 */
class AdminMenuPermissionAnnotationTest {

    @Test
    void statsControllersRequireStatsReadAtClassLevel() {
        for (Class<?> controller : new Class<?>[] {
                ContentStatsController.class,
                ContentUsageStatsController.class,
                AssetStatsController.class}) {
            PreAuthorize preAuthorize = controller.getAnnotation(PreAuthorize.class);
            assertThat(preAuthorize).as(controller.getSimpleName()).isNotNull();
            assertThat(preAuthorize.value()).isEqualTo("@perm.has('STATS','READ')");
        }
    }

    @Test
    void contentHitStatsRequireStatsRead() {
        assertThat(permissionsOf(ContentHitStatsController.class))
                .containsEntry("daily", "@perm.has('STATS','READ')");
    }

    @Test
    void contentTemplateEndpointsUseContentTemplateCodeIncludingReads() {
        Map<String, String> perms = permissionsOf(ContentTypesController.class);
        assertThat(perms).containsEntry("list", "@perm.has('CONTENT_TEMPLATE','READ') or @perm.has('CONTENT','READ')");
        assertThat(perms).containsEntry("getById", "@perm.has('CONTENT_TEMPLATE','READ') or @perm.has('CONTENT','READ')");
        assertThat(perms).containsEntry("create", "@perm.has('CONTENT_TEMPLATE','CREATE')");
        assertThat(perms).containsEntry("update", "@perm.has('CONTENT_TEMPLATE','UPDATE')");
        assertThat(perms).containsEntry("deleteDraft", "@perm.has('CONTENT_TEMPLATE','DELETE')");
        assertThat(perms.values()).allMatch(v -> v.contains("'CONTENT_TEMPLATE'"));
    }

    @Test
    void commonCodeEndpointsUseCommonCodeCode() {
        Map<String, String> perms = permissionsOf(CommonCodeController.class);
        assertThat(perms).containsEntry("listGroups", "@perm.has('COMMON_CODE','READ')");
        assertThat(perms).containsEntry("getGroup", "@perm.has('COMMON_CODE','READ')");
        // 사용자 편집 화면의 그룹 드롭다운 소비자 때문에 USER_ADMIN:READ OR 조건을 유지한다.
        String consumerRead = "@perm.has('COMMON_CODE','READ') or @perm.has('USER_ADMIN','READ')";
        assertThat(perms).containsEntry("getGroupByKey", consumerRead);
        assertThat(perms).containsEntry("listChildren", consumerRead);
        assertThat(perms).containsEntry("createGroup", "@perm.has('COMMON_CODE','CREATE')");
        assertThat(perms).containsEntry("updateGroup", "@perm.has('COMMON_CODE','UPDATE')");
        assertThat(perms).containsEntry("reorderGroups", "@perm.has('COMMON_CODE','UPDATE')");
        assertThat(perms).containsEntry("getItem", "@perm.has('COMMON_CODE','READ')");
        assertThat(perms).containsEntry("createItem", "@perm.has('COMMON_CODE','CREATE')");
        assertThat(perms).containsEntry("updateItem", "@perm.has('COMMON_CODE','UPDATE')");
        assertThat(perms).containsEntry("reorderItems", "@perm.has('COMMON_CODE','UPDATE')");
        assertThat(perms).containsEntry("tree", "@perm.has('COMMON_CODE','READ')");
        assertThat(perms).containsEntry("deleteGroup", "@perm.has('COMMON_CODE','DELETE')");
        assertThat(perms).containsEntry("deleteItem", "@perm.has('COMMON_CODE','DELETE')");
        assertThat(perms.values()).allMatch(v -> v.contains("'COMMON_CODE'"));
        assertThat(perms.values()).noneMatch(v -> v.contains("RBAC_ADMIN") || v.contains("isSuperAdmin"));
    }

    @Test
    void siteManagementEndpointsUseDedicatedCodes() {
        assertCrud(PostController.class, "SITE_POST",
                "listGroups", "createGroup", "updateGroup", "deleteGroup");
        Map<String, String> posts = permissionsOf(PostController.class);
        assertThat(posts).containsEntry("listPosts", "@perm.has('SITE_POST','READ')");
        assertThat(posts).containsEntry("getPost", "@perm.has('SITE_POST','READ')");
        assertThat(posts).containsEntry("createPost", "@perm.has('SITE_POST','CREATE')");
        assertThat(posts).containsEntry("updatePost", "@perm.has('SITE_POST','UPDATE')");
        assertThat(posts).containsEntry("deletePost", "@perm.has('SITE_POST','DELETE')");
        assertThat(posts).containsEntry("incrementPostViewCount", "@perm.has('SITE_POST','UPDATE')");

        assertCrud(PopupController.class, "SITE_POPUP", "list", "create", "update", "delete");
        assertThat(permissionsOf(PopupController.class))
                .containsEntry("get", "@perm.has('SITE_POPUP','READ')");
        assertCrud(BannerController.class, "SITE_BANNER", "list", "create", "update", "delete");
        assertThat(permissionsOf(BannerController.class))
                .containsEntry("get", "@perm.has('SITE_BANNER','READ')");
        assertCrud(AuthorController.class, "SITE_AUTHOR", "list", "create", "update", "delete");
        assertThat(permissionsOf(AuthorController.class))
                .containsEntry("get", "@perm.has('SITE_AUTHOR','READ')")
                .containsEntry("listMappedPosts", "@perm.has('SITE_AUTHOR','READ')");

        assertCrud(CssThemeController.class, "SITE_CSS_THEME", "list", "create", "update", "delete");
        assertThat(permissionsOf(CssThemeController.class))
                .containsEntry("get", "@perm.has('SITE_CSS_THEME','READ')")
                .containsEntry("listAssignments", "@perm.has('SITE_CSS_THEME','READ')")
                .containsEntry("preview", "@perm.has('SITE_CSS_THEME','READ')")
                .containsEntry("listMenuTargets", "@perm.has('SITE_CSS_THEME','READ')")
                .containsEntry("findContentTarget", "@perm.has('SITE_CSS_THEME','READ')")
                .containsEntry("validate", "@perm.has('SITE_CSS_THEME','READ')")
                .containsEntry("assign", "@perm.has('SITE_CSS_THEME','UPDATE')")
                .containsEntry("unassign", "@perm.has('SITE_CSS_THEME','UPDATE')");

        assertCrud(TagController.class, "TAXONOMY", "list", "create", "update", "delete");
        assertThat(permissionsOf(TagController.class))
                .containsEntry("get", "@perm.has('TAXONOMY','READ')")
                .containsEntry("merge", "@perm.has('TAXONOMY','UPDATE')");
    }

    @Test
    void inboxTemplateEndpointsUseInboxTemplateCode() {
        Map<String, String> perms = permissionsOf(NotificationTemplateAdminController.class);
        assertThat(perms).containsEntry("list", "@perm.has('INBOX_TEMPLATE','READ')");
        assertThat(perms).containsEntry("get", "@perm.has('INBOX_TEMPLATE','READ')");
        assertThat(perms).containsEntry("upsert", "@perm.has('INBOX_TEMPLATE','CREATE')");
        assertThat(perms).containsEntry("update", "@perm.has('INBOX_TEMPLATE','UPDATE')");
        assertThat(perms).containsEntry("updatePut", "@perm.has('INBOX_TEMPLATE','UPDATE')");
        assertThat(perms).containsEntry("delete", "@perm.has('INBOX_TEMPLATE','DELETE')");
        assertThat(permissionsOf(NotificationTemplateExportController.class))
                .containsEntry("export", "@perm.has('INBOX_TEMPLATE','EXPORT_EXCEL')");
    }

    @Test
    void deployApprovalEndpointsUseContentDeployCode() {
        Map<String, String> perms = permissionsOf(DeployController.class);
        assertThat(perms).containsEntry("queueSummary", "@perm.has('CONTENT_DEPLOY','READ')");
        assertThat(perms).containsEntry("queue", "@perm.has('CONTENT_DEPLOY','READ')");
        assertThat(perms).containsEntry("getDeployDetail", "@perm.has('CONTENT_DEPLOY','READ')");
        assertThat(perms).containsEntry("approveDeploy", "@perm.has('CONTENT_DEPLOY','UPDATE')");
        assertThat(perms).containsEntry("rejectDeploy", "@perm.has('CONTENT_DEPLOY','UPDATE')");
        // 발행 신청(실무자 본인 신청) 흐름은 CONTENT 코드로 남는다.
        assertThat(perms).containsEntry("create", "@perm.has('CONTENT','UPDATE')");
        assertThat(perms).containsEntry("cancelMyRequest", "@perm.has('CONTENT','UPDATE')");
        assertThat(perms.values()).noneMatch(v -> v.contains("RBAC_ADMIN") || v.contains("isSuperAdmin"));
    }

    @Test
    void cacheAndSearchOperationsUseDedicatedCodes() {
        Map<String, String> cache = permissionsOf(PublishCacheAdminController.class);
        assertThat(cache).containsEntry("status", "@perm.has('SITE_CACHE','READ')");
        assertThat(cache).containsEntry("history", "@perm.has('SITE_CACHE','READ')");
        assertThat(cache).containsEntry("flush", "@perm.has('SITE_CACHE','UPDATE')");

        Map<String, String> search = permissionsOf(SearchAdminController.class);
        assertThat(search).containsEntry("reindexHistory", "@perm.has('SEARCH_INDEX','READ')");
        assertThat(search).containsEntry("reindexAll", "@perm.has('SEARCH_INDEX','UPDATE')");
    }

    @Test
    void assetMetadataSchemaEndpointsUseAssetCategoryCode() {
        // 전용 메뉴가 없는 코드는 매트릭스 동기화에서 사라지므로, 자산 분류 메뉴
        // 코드(ASSET_CATEGORY)로 통일해 위임이 유지되게 한다.
        Map<String, String> perms = permissionsOf(AssetMetadataSchemaController.class);
        assertThat(perms).containsEntry("listMetadataSchemas", "@perm.has('ASSET_CATEGORY','READ')");
        assertThat(perms).containsEntry("getMetadataSchema", "@perm.has('ASSET_CATEGORY','READ')");
        assertThat(perms).containsEntry("createMetadataSchema", "@perm.has('ASSET_CATEGORY','CREATE')");
        assertThat(perms).containsEntry("updateMetadataSchema", "@perm.has('ASSET_CATEGORY','UPDATE')");
        assertThat(perms).containsEntry("deleteMetadataSchema", "@perm.has('ASSET_CATEGORY','DELETE')");
        assertThat(perms).containsEntry("createMetadataField", "@perm.has('ASSET_CATEGORY','CREATE')");
        assertThat(perms).containsEntry("updateMetadataField", "@perm.has('ASSET_CATEGORY','UPDATE')");
        assertThat(perms).containsEntry("deleteMetadataField", "@perm.has('ASSET_CATEGORY','DELETE')");
        assertThat(perms.values()).noneMatch(v -> v.contains("isSuperAdmin"));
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

    @Test
    void rbacAdminCodeIsOnlyForPermissionManagement() {
        Map<String, String> perms = permissionsOf(RbacAdminController.class);
        assertThat(perms.values()).allMatch(v -> v.contains("'RBAC_ADMIN'"));
    }

    @Test
    void adminUserEndpointsUseUserAdminCodeWithSelfAccessKept() {
        Map<String, String> perms = permissionsOf(AdminUserController.class);
        assertThat(perms).containsEntry("roleOptions", "@perm.has('USER_ADMIN','READ')");
        assertThat(perms).containsEntry("departmentOptions", "isAuthenticated()");
        assertThat(perms).containsEntry("create", "@perm.has('USER_ADMIN','CREATE')");
        assertThat(perms).containsEntry(
                "getByUserId", "@perm.canAccessUser(#userId) or @perm.has('USER_ADMIN','READ')");
        assertThat(perms).containsEntry("resetPassword", "@perm.has('USER_ADMIN','UPDATE')");
        assertThat(perms).containsEntry(
                "patch", "@perm.canAccessUser(#userId) or @perm.has('USER_ADMIN','UPDATE')");
        assertThat(perms).containsEntry("list", "@perm.has('USER_ADMIN','READ')");
        assertThat(perms.values()).noneMatch(v -> v.contains("isSuperAdmin"));
    }

    private void assertCrud(
            Class<?> controller, String resource,
            String readMethod, String createMethod, String updateMethod, String deleteMethod) {
        Map<String, String> perms = permissionsOf(controller);
        assertThat(perms).as(controller.getSimpleName())
                .containsEntry(readMethod, "@perm.has('" + resource + "','READ')")
                .containsEntry(createMethod, "@perm.has('" + resource + "','CREATE')")
                .containsEntry(updateMethod, "@perm.has('" + resource + "','UPDATE')")
                .containsEntry(deleteMethod, "@perm.has('" + resource + "','DELETE')");
        assertThat(perms.values())
                .as(controller.getSimpleName())
                .allMatch(v -> v.contains("'" + resource + "'"))
                .noneMatch(v -> v.contains("RBAC_ADMIN") || v.contains("isSuperAdmin"));
    }

    private Map<String, String> permissionsOf(Class<?> controller) {
        return Arrays.stream(controller.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(PreAuthorize.class))
                .collect(Collectors.toMap(
                        Method::getName,
                        m -> m.getAnnotation(PreAuthorize.class).value()));
    }
}
