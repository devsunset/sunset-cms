package com.sunset.cms.author.site.quality.service.support;

import java.util.ArrayList;
import java.util.List;

/**
 * BlockLinkExtractor 클래스.
 *
 * 콘텐츠 블록에서 검사할 링크 대상을 모두 뽑는다. 본문 링크뿐 아니라
 * 버튼·카드·배너·빠른 메뉴·공지 목록의 링크, 동영상 주소, 갤러리 이미지,
 * 이미지 블록의 자산 참조까지 포함한다.
 */
public final class BlockLinkExtractor {

    private BlockLinkExtractor() {}

    /**
     * 링크 대상 한 건. kind는 LINK/IMAGE/VIDEO/FILE/ASSET 중 하나이며,
     * ASSET은 자산 ID(assetId) 또는 스토리지 UUID(assetUuid)로 존재 여부를 확인한다.
     */
    public record LinkTarget(
            String blockId,
            String blockType,
            String kind,
            String url,
            String label,
            Long assetId,
            String assetUuid) {

        static LinkTarget of(ContentBlocks.Block block, String kind, String url, String label) {
            return new LinkTarget(block.id(), block.type(), kind, url == null ? "" : url.trim(),
                    label == null ? "" : label.trim(), null, null);
        }

        static LinkTarget asset(ContentBlocks.Block block, Long assetId, String assetUuid, String label) {
            return new LinkTarget(block.id(), block.type(), "ASSET", "", label == null ? "" : label.trim(),
                    assetId, assetUuid);
        }
    }

    public static List<LinkTarget> extract(List<ContentBlocks.Block> blocks) {
        List<LinkTarget> out = new ArrayList<>();
        for (ContentBlocks.Block block : blocks) {
            switch (block.type()) {
                case "RICH_TEXT" -> {
                    for (HtmlScan.Anchor anchor : HtmlScan.anchors(block.text("html"))) {
                        if (anchor.href() != null && !anchor.href().isBlank()) {
                            out.add(LinkTarget.of(block, "LINK", anchor.href(), anchor.text()));
                        }
                    }
                    for (HtmlScan.Image image : HtmlScan.images(block.text("html"))) {
                        if (image.src() != null && !image.src().isBlank()) {
                            out.add(LinkTarget.of(block, "IMAGE", image.src(), image.alt()));
                        }
                    }
                }
                case "CTA", "CARD", "BANNER", "TITLE_BANNER" -> {
                    addIfPresent(out, block, "LINK", block.text("href"), block.text("label"));
                    if ("TITLE_BANNER".equals(block.type())) {
                        addIfPresent(out, block, "IMAGE", block.text("image"), block.text("title"));
                    }
                }
                case "FILE_DOWNLOAD" -> addIfPresent(out, block, "FILE", block.text("href"), block.text("label"));
                case "VIDEO" -> addIfPresent(out, block, "VIDEO", block.text("url"), block.text("title"));
                case "QUICK_LINKS", "NOTICE_LIST" -> {
                    for (String line : lines(block.text("items"))) {
                        String[] parts = line.split("\\|", -1);
                        if (parts.length >= 3) {
                            addIfPresent(out, block, "LINK", parts[2], parts[0]);
                        }
                    }
                }
                case "GALLERY" -> {
                    for (String line : lines(block.text("items"))) {
                        String[] parts = line.split("\\|", 2);
                        addIfPresent(out, block, "IMAGE", parts[0], parts.length > 1 ? parts[1] : "");
                    }
                }
                case "IMAGE" -> {
                    addAsset(out, block, block.longValue("webAssetId"), block.text("webStorageUuid"), "웹 이미지");
                    addAsset(out, block, block.longValue("mobileAssetId"), block.text("mobileStorageUuid"), "모바일 이미지");
                }
                default -> {
                    // 링크를 갖지 않는 블록(제목·인용·표·목록 등)은 대상이 아니다.
                }
            }
        }
        return out;
    }

    private static void addIfPresent(
            List<LinkTarget> out, ContentBlocks.Block block, String kind, String url, String label) {
        if (url != null && !url.isBlank()) {
            out.add(LinkTarget.of(block, kind, url, label));
        }
    }

    private static void addAsset(
            List<LinkTarget> out, ContentBlocks.Block block, Long assetId, String assetUuid, String label) {
        String uuid = assetUuid == null ? "" : assetUuid.trim();
        if (assetId != null || !uuid.isEmpty()) {
            out.add(LinkTarget.asset(block, assetId, uuid.isEmpty() ? null : uuid, label));
        }
    }

    static List<String> lines(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }
        List<String> out = new ArrayList<>();
        for (String line : value.split("\\n")) {
            String trimmed = line.trim();
            if (!trimmed.isEmpty()) {
                out.add(trimmed);
            }
        }
        return out;
    }
}
