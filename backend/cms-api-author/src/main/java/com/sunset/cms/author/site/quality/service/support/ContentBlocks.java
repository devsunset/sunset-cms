package com.sunset.cms.author.site.quality.service.support;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;

/**
 * ContentBlocks 클래스.
 *
 * 콘텐츠 metadata(JSONB)의 blocks 배열을 점검용 평면 목록으로 펼친다.
 * 레이아웃 블록(LAYOUT_ROW)의 자식은 저장 형식(columns.left/right)과
 * 공개 변환 형식(children)을 모두 받아 화면 순서대로 이어 붙인다.
 * 깨진 JSON·알 수 없는 형태는 빈 목록으로 취급해 점검 전체가 멈추지 않게 한다.
 */
public final class ContentBlocks {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final int MAX_DEPTH = 5;
    private static final int MAX_BLOCKS = 2_000;

    private ContentBlocks() {}

    /** 점검 대상 블록 한 개. data는 원본 JSON 노드(없으면 빈 객체 노드). */
    public record Block(String id, String type, JsonNode data) {

        public String text(String field) {
            JsonNode value = data == null ? null : data.get(field);
            return value != null && value.isTextual() ? value.asText() : "";
        }

        public Long longValue(String field) {
            JsonNode value = data == null ? null : data.get(field);
            return value != null && value.isNumber() ? value.longValue() : null;
        }

        public int intValue(String field, int fallback) {
            JsonNode value = data == null ? null : data.get(field);
            return value != null && value.isNumber() ? value.intValue() : fallback;
        }
    }

    public static List<Block> parse(String metadataJson) {
        if (metadataJson == null || metadataJson.isBlank()) {
            return List.of();
        }
        try {
            JsonNode root = MAPPER.readTree(metadataJson);
            JsonNode blocks = root == null ? null : root.get("blocks");
            if (blocks == null || !blocks.isArray()) {
                return List.of();
            }
            List<Block> out = new ArrayList<>();
            for (JsonNode node : blocks) {
                append(node, 0, out);
                if (out.size() >= MAX_BLOCKS) {
                    break;
                }
            }
            return out;
        } catch (Exception e) {
            return List.of();
        }
    }

    private static void append(JsonNode node, int depth, List<Block> out) {
        if (node == null || !node.isObject() || depth > MAX_DEPTH || out.size() >= MAX_BLOCKS) {
            return;
        }
        String type = node.path("type").asText("");
        if (type.isBlank()) {
            return;
        }
        String id = node.path("id").asText("");
        JsonNode data = node.get("data");
        out.add(new Block(id.isBlank() ? null : id, type, data != null && data.isObject() ? data : MAPPER.createObjectNode()));
        if (!"LAYOUT_ROW".equals(type) || data == null) {
            return;
        }
        JsonNode children = data.get("children");
        if (children != null && children.isArray() && !children.isEmpty()) {
            for (JsonNode child : children) {
                append(child, depth + 1, out);
            }
            return;
        }
        JsonNode columns = data.get("columns");
        if (columns == null || !columns.isObject()) {
            return;
        }
        JsonNode left = columns.get("left");
        JsonNode right = columns.get("right");
        int max = Math.max(size(left), size(right));
        for (int i = 0; i < max; i++) {
            if (left != null && left.isArray() && i < left.size()) {
                append(left.get(i), depth + 1, out);
            }
            if (right != null && right.isArray() && i < right.size()) {
                append(right.get(i), depth + 1, out);
            }
        }
    }

    private static int size(JsonNode node) {
        return node != null && node.isArray() ? node.size() : 0;
    }
}
