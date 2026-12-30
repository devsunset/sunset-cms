package com.sunset.cms.author.asset.asset.dto.request;

/**
 * AssetListFilterRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetListFilterRequest(
        String groupCode,
        String deptCode,
        String year,
        String month,
        String day,
        String q,
        String mimeType,
        String fileType,
        String approvalStatus,
        Long uploadedBy,
        String uploadedDateFrom,
        String uploadedDateTo,
        String createdAtFrom,
        String createdAtTo,
        String modifiedAtFrom,
        String modifiedAtTo,
        String sortBy,
        String sortDir,
        Integer page,
        Integer size,
        Long categoryId) {

    public int pageOrDefault() {
        return page != null && page >= 0 ? page : 0;
    }

    public int sizeOrDefault() {
        return size != null && size > 0 ? size : 20;
    }

    /** 목록 API에서 페이지·크기 상한을 강제할 때 사용한다. */
    public AssetListFilterRequest withClampedPaging(int maxPageSize) {
        int p = pageOrDefault();
        int s = sizeOrDefault();
        if (p < 0) {
            p = 0;
        }
        if (s <= 0 || s > maxPageSize) {
            s = maxPageSize;
        }
        return new AssetListFilterRequest(
                groupCode,
                deptCode,
                year,
                month,
                day,
                q,
                mimeType,
                fileType,
                approvalStatus,
                uploadedBy,
                uploadedDateFrom,
                uploadedDateTo,
                createdAtFrom,
                createdAtTo,
                modifiedAtFrom,
                modifiedAtTo,
                sortBy,
                sortDir,
                p,
                s,
                categoryId);
    }
}
