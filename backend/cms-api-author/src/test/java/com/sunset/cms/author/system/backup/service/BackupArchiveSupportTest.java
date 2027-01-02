package com.sunset.cms.author.system.backup.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.BuiltBackup;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.ParsedBackup;
import com.sunset.cms.common.exception.BusinessException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import org.junit.jupiter.api.Test;

/** 백업 파일 생성·파싱·체크섬·구조 검증 테스트. */
class BackupArchiveSupportTest {

    private final BackupArchiveSupport support = new BackupArchiveSupport();

    private ArrayNode contents() {
        ArrayNode contents = support.objectMapper().createArrayNode();
        ObjectNode content = contents.addObject();
        content.put("id", 5);
        content.put("title", "소개");
        content.put("slug", "intro");
        content.putObject("metadata").put("page", "x");
        content.put("serviceStatus", "PUBLISHED");
        content.put("version", 2);
        content.put("activeRevisionId", 9);
        ArrayNode revisions = content.putArray("revisions");
        ObjectNode revision = revisions.addObject();
        revision.put("id", 9);
        revision.put("contentId", 5);
        revision.put("title", "소개");
        revision.put("slug", "intro");
        revision.putObject("metadata");
        revision.put("workflowStatus", "MERGED");
        revision.put("version", 1);
        return contents;
    }

    private ArrayNode assets() {
        ArrayNode assets = support.objectMapper().createArrayNode();
        ObjectNode asset = assets.addObject();
        asset.put("id", 3);
        asset.put("groupId", 1);
        asset.put("fileKey", "ALPHA/2027/01/02/uuid/image.png");
        asset.put("originalName", "image.png");
        asset.put("title", "이미지");
        asset.put("mimeType", "image/png");
        asset.put("fileSize", 1234);
        asset.put("altText", "대체 텍스트");
        return assets;
    }

    @Test
    void buildAndParseRoundTrip() {
        BuiltBackup built = support.build(contents(), assets(), "admin", true, false);
        assertThat(built.contentCount()).isEqualTo(1);
        assertThat(built.revisionCount()).isEqualTo(1);
        assertThat(built.assetCount()).isEqualTo(1);

        ParsedBackup parsed = support.parse(built.bytes(), "backup.json.gz");
        assertThat(parsed.valid()).isTrue();
        assertThat(parsed.checksumValid()).isTrue();
        assertThat(parsed.exportedBy()).isEqualTo("admin");
        assertThat(parsed.contents()).hasSize(1);
        assertThat(parsed.assets()).hasSize(1);
        assertThat(parsed.warnings()).anyMatch(w -> w.contains("메타데이터만 복원"));
    }

    @Test
    void tamperedFileFailsChecksum() throws Exception {
        BuiltBackup built = support.build(contents(), assets(), "admin", true, false);
        String json = gunzip(built.bytes()).replace("소개", "바뀐제목");
        ParsedBackup parsed = support.parse(gzip(json), "backup.json.gz");
        assertThat(parsed.valid()).isFalse();
        assertThat(parsed.checksumValid()).isFalse();
        assertThat(parsed.errors()).anyMatch(e -> e.contains("체크섬"));
    }

    @Test
    void plainJsonAlsoAccepted() throws Exception {
        BuiltBackup built = support.build(contents(), assets(), "admin", true, false);
        ParsedBackup parsed = support.parse(
                gunzip(built.bytes()).getBytes(StandardCharsets.UTF_8), "backup.json");
        assertThat(parsed.valid()).isTrue();
    }

    @Test
    void foreignFileRejected() {
        assertThatThrownBy(() -> support.parse(
                "{\"hello\":1}".getBytes(StandardCharsets.UTF_8), "x.json"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("백업 파일이 아닙니다");
        assertThatThrownBy(() -> support.parse(new byte[0], "x.json"))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> support.parse(
                "not json".getBytes(StandardCharsets.UTF_8), "x.json"))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void structuralProblemsCollectedAsErrors() {
        ArrayNode contents = contents();
        ObjectNode broken = (ObjectNode) contents.get(0);
        broken.put("title", "");
        broken.put("serviceStatus", "WRONG");
        ObjectNode duplicate = contents.addObject();
        duplicate.setAll(broken);
        BuiltBackup built = support.build(contents, support.objectMapper().createArrayNode(),
                "admin", false, false);

        ParsedBackup parsed = support.parse(built.bytes(), "backup.json.gz");

        assertThat(parsed.valid()).isFalse();
        assertThat(parsed.errors()).anyMatch(e -> e.contains("제목이 비어"));
        assertThat(parsed.errors()).anyMatch(e -> e.contains("serviceStatus"));
        assertThat(parsed.errors()).anyMatch(e -> e.contains("중복"));
        // 체크섬 자체는 맞으므로 구조 오류와 구분된다.
        assertThat(parsed.checksumValid()).isTrue();
    }

    @Test
    void checksumIgnoresKeyOrderAndNumberFormat() throws Exception {
        BuiltBackup built = support.build(contents(), assets(), "admin", true, false);
        String json = gunzip(built.bytes());
        // 숫자 표기를 바꿔도(1234 -> 1234.0) 정규화 체크섬은 같아야 한다.
        String reformatted = json.replace("\"fileSize\":1234", "\"fileSize\":1234.0");
        assertThat(reformatted).isNotEqualTo(json);
        ParsedBackup parsed = support.parse(gzip(reformatted), "backup.json.gz");
        assertThat(parsed.checksumValid()).isTrue();
    }

    private String gunzip(byte[] bytes) throws Exception {
        try (GZIPInputStream in = new GZIPInputStream(new ByteArrayInputStream(bytes))) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private byte[] gzip(String json) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (GZIPOutputStream gzip = new GZIPOutputStream(out)) {
            gzip.write(json.getBytes(StandardCharsets.UTF_8));
        }
        return out.toByteArray();
    }
}
