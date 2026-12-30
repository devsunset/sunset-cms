package com.sunset.cms.author.home.dashboard.dto.response;

import com.sunset.cms.author.asset.asset.dto.response.AssetFacetItemResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetUploadedDateRangeBucketResponse;
import java.util.List;
/**
 * DashboardAssetFacetsResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record DashboardAssetFacetsResponse(
        List<AssetFacetItemResponse> approvalStatus,
        List<AssetFacetItemResponse> fileType,
        List<AssetFacetItemResponse> mimeTypeTopN,
        List<AssetUploadedDateRangeBucketResponse> uploadedDateRangeBuckets,
        List<AssetFacetItemResponse> fileExtensionTopN) {}
