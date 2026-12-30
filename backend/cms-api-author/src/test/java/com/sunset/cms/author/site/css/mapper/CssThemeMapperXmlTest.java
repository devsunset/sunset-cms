package com.sunset.cms.author.site.css.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateInternalRequest;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

/**
 * CSS 테마 매퍼 XML 계약 테스트. 동시 수정·원자 삭제·출처 검증 SQL이
 * 조용히 되돌아가지 않도록 실제 바인딩 SQL을 확인한다.
 */
class CssThemeMapperXmlTest {

    private static final String NAMESPACE =
            "com.sunset.cms.author.site.css.mapper.CssThemeMapper";

    private Configuration configuration() throws Exception {
        Configuration configuration = new Configuration();
        String resource = "mapper/com/sunset/cms/author/site/css/mapper/CssThemeMapper.xml";
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(resource)) {
            assertThat(input).isNotNull();
            new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments())
                    .parse();
        }
        return configuration;
    }

    private String boundSql(Configuration configuration, String statement, Object parameter) {
        return configuration.getMappedStatement(NAMESPACE + "." + statement)
                .getBoundSql(parameter).getSql().replaceAll("\\s+", " ").trim();
    }

    @Test
    void updateThemeIsConditionalAndAlwaysIncrementsVersion() throws Exception {
        String sql = boundSql(configuration(), "updateTheme", Map.of(
                "id", 1L,
                "body", new CssThemeUpdateInternalRequest("이름", null, "body {}", "a".repeat(64)),
                "expectedVersion", 3,
                "userId", "editor"));
        assertThat(sql).contains("version = version + 1");
        assertThat(sql).contains("WHERE id = ? AND version = ?");
        assertThat(sql).doesNotContain("source");
    }

    @Test
    void insertVersionDoesNotSwallowConflicts() throws Exception {
        String sql = boundSql(configuration(), "insertVersion", Map.of(
                "themeId", 1L, "version", 2, "cssBody", "body {}",
                "contentHash", "a".repeat(64), "note", "테마 수정", "userId", "editor"));
        assertThat(sql).doesNotContain("ON CONFLICT");
    }

    @Test
    void deleteThemeIsAtomicAgainstAssignments() throws Exception {
        String sql = boundSql(configuration(), "deleteTheme", Map.of("id", 1L));
        assertThat(sql).contains("NOT EXISTS");
        assertThat(sql).contains("cms_css_theme_assignment");
    }

    @Test
    void sampleVerificationAndTargetsExist() throws Exception {
        Configuration configuration = configuration();
        assertThat(boundSql(configuration, "countSampleCss",
                Map.of("contentHash", "a".repeat(64))))
                .contains("source = 'SAMPLE'");
        assertThat(boundSql(configuration, "selectMenuTargets", Map.of()))
                .contains("cms_site_node").contains("status != 'DELETED'");
        assertThat(boundSql(configuration, "selectContentTargetsBySlug",
                Map.of("slug", "guide")))
                .contains("c.slug = ?").doesNotContain("site_node_id = ?");
        Map<String, Object> withNode = new java.util.HashMap<>();
        withNode.put("slug", "guide");
        withNode.put("siteNodeId", 3L);
        assertThat(boundSql(configuration, "selectContentTargetsBySlug", withNode))
                .contains("c.site_node_id = ?");
    }

    @Test
    void resolvedThemeSkipsDeletedMenus() throws Exception {
        Map<String, Object> parameter = new java.util.HashMap<>();
        parameter.put("menuId", 1L);
        parameter.put("contentId", null);
        parameter.put("home", false);
        assertThat(boundSql(configuration(), "selectResolvedTheme", parameter))
                .contains("n.status != 'DELETED'");
    }

    @Test
    void orphanAssignmentCleanupMigrationExists() throws Exception {
        String resource = "db/migration/V16__css_theme_assignment_orphan_cleanup.sql";
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(resource)) {
            assertThat(input).isNotNull();
            String sql = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            assertThat(sql).contains("DELETE FROM cms_css_theme_assignment");
            assertThat(sql).contains("scope = 'CONTENT'");
            assertThat(sql).contains("scope = 'MENU'");
        }
    }

    @Test
    void migrationBackfillsOnlySeedsAndRestrictsAssignmentDelete() throws Exception {
        String resource = "db/migration/V7__css_theme_source_and_assignment_restrict.sql";
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(resource)) {
            assertThat(input).isNotNull();
            String sql = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            assertThat(sql).contains("source VARCHAR(16) NOT NULL DEFAULT 'MANUAL'");
            assertThat(sql).contains("created_by IS NULL");
            assertThat(sql).contains("'SAMPLE', 'UPLOAD', 'MANUAL'");
            assertThat(sql).contains("ON DELETE RESTRICT");
        }
    }
}
