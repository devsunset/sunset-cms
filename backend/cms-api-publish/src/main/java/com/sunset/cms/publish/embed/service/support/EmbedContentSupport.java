package com.sunset.cms.publish.embed.service.support;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * 발행 콘텐츠 metadata에서 외부 제공용 요약·본문 문단·블록을 뽑는다.
 * HTML은 태그를 제거한 텍스트만 제공해 외부 사이트 XSS 전파를 막는다.
 */
@Component
public class EmbedContentSupport {

    private static final List<String> TEXT_KEYS =
            List.of("text", "body", "content", "html", "title", "heading", "caption", "description");
    private static final int MAX_PARAGRAPHS = 200;
    private static final int MAX_PARAGRAPH_LENGTH = 5000;

    public String summary(Map<String, Object> metadata) {
        if (metadata == null) {
            return null;
        }
        Object summary = metadata.get("summary");
        if (summary == null && metadata.get("page") instanceof Map<?, ?> page
                && page.get("meta") instanceof Map<?, ?> meta) {
            summary = meta.get("description");
        }
        return summary == null ? null : stripHtml(summary.toString());
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> blocks(Map<String, Object> metadata) {
        if (metadata == null || !(metadata.get("blocks") instanceof List<?> rawBlocks)) {
            return List.of();
        }
        List<Map<String, Object>> blocks = new ArrayList<>();
        for (Object raw : rawBlocks) {
            if (raw instanceof Map<?, ?>) {
                blocks.add((Map<String, Object>) raw);
            }
        }
        return blocks;
    }

    /** 블록에서 읽을 수 있는 텍스트만 문단 목록으로 뽑는다(중첩 블록 포함). */
    public List<String> paragraphs(Map<String, Object> metadata) {
        List<String> paragraphs = new ArrayList<>();
        for (Map<String, Object> block : blocks(metadata)) {
            collectText(block, paragraphs, 0);
            if (paragraphs.size() >= MAX_PARAGRAPHS) {
                break;
            }
        }
        if (paragraphs.isEmpty() && metadata != null && metadata.get("body") != null) {
            String body = stripHtml(metadata.get("body").toString());
            if (body != null && !body.isBlank()) {
                paragraphs.add(truncate(body));
            }
        }
        return paragraphs;
    }

    private void collectText(Object node, List<String> out, int depth) {
        if (node == null || depth > 6 || out.size() >= MAX_PARAGRAPHS) {
            return;
        }
        if (node instanceof Map<?, ?> map) {
            for (String key : TEXT_KEYS) {
                Object value = map.get(key);
                if (value instanceof String text) {
                    String cleaned = stripHtml(text);
                    if (cleaned != null && !cleaned.isBlank() && !out.contains(cleaned)) {
                        out.add(truncate(cleaned));
                    }
                }
            }
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                if (entry.getValue() instanceof Map<?, ?> || entry.getValue() instanceof List<?>) {
                    collectText(entry.getValue(), out, depth + 1);
                }
            }
        } else if (node instanceof List<?> list) {
            for (Object item : list) {
                collectText(item, out, depth + 1);
            }
        }
    }

    static String stripHtml(String raw) {
        if (raw == null) {
            return null;
        }
        String text = raw
                .replaceAll("(?is)<script.*?</script>", " ")
                .replaceAll("(?is)<style.*?</style>", " ")
                .replaceAll("(?i)<br\\s*/?>", "\n")
                .replaceAll("(?i)</p>", "\n")
                .replaceAll("<[^>]+>", " ")
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'");
        return text.replaceAll("[ \\t]+", " ").replaceAll("\\n{3,}", "\n\n").trim();
    }

    private static String truncate(String text) {
        return text.length() > MAX_PARAGRAPH_LENGTH
                ? text.substring(0, MAX_PARAGRAPH_LENGTH)
                : text;
    }
}
