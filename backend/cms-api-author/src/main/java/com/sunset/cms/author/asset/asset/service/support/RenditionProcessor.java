package com.sunset.cms.author.asset.asset.service.support;

/**
 * RenditionProcessor 인터페이스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public interface RenditionProcessor {

    /**
     * 해당 자산에 대해 렌디션 생성 작업을 요청합니다. 구현체는 비동기·동기 여부를 스스로 결정합니다.
     *
     * @param preset 프로세서별 해석(예: profile-v1)
     */
    void requestRenditions(long assetId, String fileKey, String mimeType, String preset);
}

