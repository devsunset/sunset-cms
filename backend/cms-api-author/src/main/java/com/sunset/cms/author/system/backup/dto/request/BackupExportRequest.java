package com.sunset.cms.author.system.backup.dto.request;

/** 백업 내보내기 옵션. 생략하면 자산 포함·휴지통 제외가 기본이다. */
public record BackupExportRequest(
        Boolean includeAssets,
        Boolean includeTrashedContents) {

    public boolean assetsIncluded() {
        return !Boolean.FALSE.equals(includeAssets);
    }

    public boolean trashedIncluded() {
        return Boolean.TRUE.equals(includeTrashedContents);
    }
}
