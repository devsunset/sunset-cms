package com.sunset.cms.author.asset.asset.service.support;

/**
 * AssetListMode 열거형.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public enum AssetListMode {
    /** 활성 자산 목록(업로드일 필터·요청 정렬 사용). */
    ACTIVE_LIST,
    /** Facet 집계(정렬은 업로드일 내림차순 고정). */
    FACET,
    /** 휴지통 목록(업로드일 쿼리 미사용). */
    TRASH_LIST,
    /** Excel 내보내기(업로드일 쿼리 미사용). */
    EXPORT
}
