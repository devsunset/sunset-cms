package com.sunset.cms.author.assets.service;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * DB 커밋 이후 선택된 렌디션 처리 전략(external/internal/off)으로 작업을 요청한다.
 */
@Component
@RequiredArgsConstructor
/**
 * AssetRenditionListener 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AssetRenditionListener {

    private final RenditionProcessor renditionProcessor;

    /**
     * 트랜잭션 커밋 후 비동기로 {@link RenditionProcessor#requestRenditions(long, String, String, String)} 를 호출합니다.
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    @Async
    public void onAssetRenditionRequested(AssetRenditionRequestedEvent e) {
        renditionProcessor.requestRenditions(e.assetId(), e.fileKey(), e.mimeType(), e.preset());
    }
}

