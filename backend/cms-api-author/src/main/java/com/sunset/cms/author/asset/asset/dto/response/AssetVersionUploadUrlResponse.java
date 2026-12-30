package com.sunset.cms.author.asset.asset.dto.response;

/** 자산 버전 업로드 URL 발급 응답. JSON 필드명은 기존 Map 응답과 동일하다. */
public record AssetVersionUploadUrlResponse(
        String uploadUrl,
        String fileKey,
        int versionNo,
        String comment,
        String filename) {
}
