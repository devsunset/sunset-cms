package com.sunset.cms.author.asset.asset.service.support;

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

