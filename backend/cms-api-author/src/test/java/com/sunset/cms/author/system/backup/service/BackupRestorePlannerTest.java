package com.sunset.cms.author.system.backup.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.author.system.backup.dto.response.BackupAssetKeyInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupContentKeyInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRevisionInternalResponse;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.ParsedBackup;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Existence;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Mode;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Plan;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** 복원 계획(생성·갱신·건너뜀·충돌·참조 대체) 테스트. */
class BackupRestorePlannerTest {

    private final BackupArchiveSupport support = new BackupArchiveSupport();
    private final BackupRestorePlanner planner = new BackupRestorePlanner(support);

    private ObjectNode content(long id, String slug, Long siteNodeId) {
        ObjectNode content = support.objectMapper().createObjectNode();
        content.put("id", id);
        content.put("title", "콘텐츠 " + id);
        if (slug != null) {
            content.put("slug", slug);
        }
        content.putObject("metadata");
        content.put("serviceStatus", "UNPUBLISHED");
        content.put("version", 1);
        if (siteNodeId != null) {
            content.put("siteNodeId", siteNodeId);
        }
        content.put("authorId", "ghost");
        content.putArray("revisions");
        return content;
    }

    private ObjectNode asset(long id, String fileKey, long groupId) {
        ObjectNode asset = support.objectMapper().createObjectNode();
        asset.put("id", id);
        asset.put("groupId", groupId);
        asset.put("fileKey", fileKey);
        asset.put("originalName", "a.png");
        asset.put("title", "자산 " + id);
        asset.put("mimeType", "image/png");
        asset.put("fileSize", 10);
        asset.put("uploadedBy", "ghost");
        return asset;
    }

    private ParsedBackup parsed(ArrayNode contents, ArrayNode assets) {
        return support.parse(
                support.build(contents, assets, "admin", true, false).bytes(), "backup.json.gz");
    }

    private Existence existence() {
        return new Existence(
                List.of(new BackupContentKeyInternalResponse(5L, "intro", 1L, false)),
                List.of(new BackupAssetKeyInternalResponse(3L, "ALPHA/a.png")),
                List.of(),
                Set.of(1L),
                Set.of(),
                Set.of("admin"),
                Set.of(1L),
                Set.of());
    }

    @Test
    void overwriteCreatesAndUpdates() {
        ArrayNode contents = support.objectMapper().createArrayNode();
        contents.add(content(5, "intro", 1L));
        contents.add(content(6, "new-page", 1L));
        ArrayNode assets = support.objectMapper().createArrayNode();
        assets.add(asset(3, "ALPHA/a.png", 1));
        assets.add(asset(4, "ALPHA/b.png", 1));

        Plan plan = planner.plan(parsed(contents, assets), existence(), Mode.OVERWRITE, "admin");

        assertThat(plan.counts().contentCreate()).isEqualTo(1);
        assertThat(plan.counts().contentUpdate()).isEqualTo(1);
        assertThat(plan.counts().assetCreate()).isEqualTo(1);
        assertThat(plan.counts().assetUpdate()).isEqualTo(1);
        assertThat(plan.conflicts()).isEmpty();
        // 사라진 작성자는 복원 실행자로 대체된다.
        assertThat(plan.contents()).allMatch(action -> "admin".equals(action.request().authorId()));
    }

    @Test
    void skipExistingLeavesExistingAlone() {
        ArrayNode contents = support.objectMapper().createArrayNode();
        contents.add(content(5, "intro", 1L));
        contents.add(content(6, "new-page", 1L));
        ArrayNode assets = support.objectMapper().createArrayNode();
        assets.add(asset(3, "ALPHA/a.png", 1));

        Plan plan = planner.plan(parsed(contents, assets), existence(), Mode.SKIP_EXISTING, "admin");

        assertThat(plan.counts().contentSkip()).isEqualTo(1);
        assertThat(plan.counts().contentCreate()).isEqualTo(1);
        assertThat(plan.counts().assetSkip()).isEqualTo(1);
        assertThat(plan.contents()).hasSize(1);
    }

    @Test
    void slugConflictSkipsOnlyThatContent() {
        ArrayNode contents = support.objectMapper().createArrayNode();
        // 기존 콘텐츠 5가 intro를 점유 중인데 파일의 다른 콘텐츠 7도 intro를 쓴다.
        contents.add(content(7, "intro", 1L));
        contents.add(content(8, "fine", 1L));

        Plan plan = planner.plan(parsed(contents, support.objectMapper().createArrayNode()),
                existence(), Mode.OVERWRITE, "admin");

        assertThat(plan.counts().contentConflict()).isEqualTo(1);
        assertThat(plan.counts().contentCreate()).isEqualTo(1);
        assertThat(plan.conflicts()).hasSize(1);
        assertThat(plan.conflicts().get(0).reason()).contains("intro");
    }

    @Test
    void missingReferencesAreClearedWithWarnings() {
        ArrayNode contents = support.objectMapper().createArrayNode();
        ObjectNode content = content(6, "page", 99L);
        content.put("contentTypeId", 77);
        contents.add(content);
        ArrayNode assets = support.objectMapper().createArrayNode();
        ObjectNode asset = asset(4, "ALPHA/b.png", 1);
        asset.put("categoryId", 55);
        assets.add(asset);

        Plan plan = planner.plan(parsed(contents, assets), existence(), Mode.OVERWRITE, "admin");

        assertThat(plan.contents().get(0).request().siteNodeId()).isNull();
        assertThat(plan.contents().get(0).request().contentTypeId()).isNull();
        assertThat(plan.assets().get(0).request().categoryId()).isNull();
        assertThat(plan.warnings()).anyMatch(w -> w.contains("사이트 노드 99"));
        assertThat(plan.warnings()).anyMatch(w -> w.contains("분류 55"));
    }

    @Test
    void assetWithMissingGroupIsConflict() {
        ArrayNode assets = support.objectMapper().createArrayNode();
        assets.add(asset(4, "ALPHA/b.png", 42));

        Plan plan = planner.plan(parsed(support.objectMapper().createArrayNode(), assets),
                existence(), Mode.OVERWRITE, "admin");

        assertThat(plan.counts().assetConflict()).isEqualTo(1);
        assertThat(plan.assets()).isEmpty();
        assertThat(plan.conflicts().get(0).reason()).contains("그룹 42");
    }

    @Test
    void revisionVersionCollisionUpdatesExistingRevision() {
        ArrayNode contents = support.objectMapper().createArrayNode();
        ObjectNode content = content(5, "intro", 1L);
        ObjectNode revision = ((ArrayNode) content.get("revisions")).addObject();
        revision.put("id", 100);
        revision.put("contentId", 5);
        revision.put("title", "소개");
        revision.putObject("metadata");
        revision.put("workflowStatus", "DRAFT");
        revision.put("version", 1);
        content.put("activeRevisionId", 100);
        contents.add(content);

        Existence existence = new Existence(
                List.of(new BackupContentKeyInternalResponse(5L, "intro", 1L, false)),
                List.of(),
                List.of(new BackupRevisionInternalResponse(
                        9L, 5L, "옛 제목", "intro", Map.of(), null, "MERGED", 1,
                        null, null, null, "admin", null)),
                Set.of(1L), Set.of(), Set.of("admin"), Set.of(1L), Set.of());

        Plan plan = planner.plan(parsed(contents, support.objectMapper().createArrayNode()),
                existence, Mode.OVERWRITE, "admin");

        assertThat(plan.contents()).hasSize(1);
        assertThat(plan.contents().get(0).revisions()).hasSize(1);
        assertThat(plan.contents().get(0).revisions().get(0).create()).isFalse();
        assertThat(plan.contents().get(0).revisions().get(0).request().id()).isEqualTo(9L);
        assertThat(plan.contents().get(0).activeRevisionId()).isEqualTo(9L);
    }
}
