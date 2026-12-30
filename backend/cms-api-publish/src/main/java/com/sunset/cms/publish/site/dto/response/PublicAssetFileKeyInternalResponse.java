package com.sunset.cms.publish.site.dto.response;

/**
 * PublicAssetFileKeyInternalResponse 레코드.
 *
 * 레거시 Author 프록시 경로(/api/admin/assets/{id}/original)로 저장된 배너·팝업
 * 이미지를 공개 경로(/assets/{storageUuid}/{파일명})로 바꾸기 위한 자산 조회 행.
 */
public record PublicAssetFileKeyInternalResponse(Long id, String fileKey) {}
