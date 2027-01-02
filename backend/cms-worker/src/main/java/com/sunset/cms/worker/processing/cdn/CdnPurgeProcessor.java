package com.sunset.cms.worker.processing.cdn;

import com.sunset.cms.common.cdn.CdnPurgeClient;
import com.sunset.cms.common.cdn.CdnPurgePayloadSupport;
import com.sunset.cms.common.cdn.CdnPurgeResult;
import com.sunset.cms.common.security.SecretCipher;
import com.sunset.cms.worker.processing.cdn.dto.request.CdnPurgeLogInsertInternalRequest;
import com.sunset.cms.worker.processing.cdn.dto.response.CdnTargetInternalResponse;
import com.sunset.cms.worker.processing.cdn.mapper.CdnPurgeMapper;
import com.sunset.cms.worker.processing.deploy.dto.response.ContentDeployInternalResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 발행 이벤트에 대한 CDN purge 웹훅 발송.
 *
 * <p>활성화된 대상이 없으면 아무것도 하지 않는다. 발송 실패는 이력에 남기고
 * 발행 후처리 자체를 막지 않는다(설정 화면에서 재발송 가능).</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CdnPurgeProcessor {

    private final CdnPurgeMapper cdnPurgeMapper;
    private final CdnPurgeClient purgeClient;
    private final CdnPurgePayloadSupport payloadSupport;
    private final SecretCipher secretCipher;

    /** 발행·취소·삭제 이벤트 한 건을 활성화된 모든 CDN 대상에 발송한다. */
    public void purgeForEvent(ContentDeployInternalResponse event) {
        List<CdnTargetInternalResponse> targets;
        try {
            targets = cdnPurgeMapper.selectEnabledTargets();
        } catch (RuntimeException e) {
            // V30 마이그레이션 전이거나 DB 일시 오류면 발행 후처리를 막지 않는다.
            log.warn("[CDN-PURGE] 대상 조회 실패, 이번 이벤트는 건너뜁니다: {}", e.getMessage());
            return;
        }
        if (targets == null || targets.isEmpty()) {
            return;
        }
        Long contentId = event.aggregateId();
        String slug = slugOf(event, contentId);
        List<String> paths = payloadSupport.pathsForSlug(slug);
        for (CdnTargetInternalResponse target : targets) {
            dispatch(target, event.eventType(), contentId, slug, paths);
        }
    }

    private void dispatch(
            CdnTargetInternalResponse target,
            String eventType,
            Long contentId,
            String slug,
            List<String> paths) {
        String deliveryId = UUID.randomUUID().toString();
        List<String> urls = payloadSupport.urlsFor(target.publicBaseUrl(), paths);
        CdnPurgeResult result;
        try {
            String secret =
                    target.signingSecretEncrypted() == null
                                    || target.signingSecretEncrypted().isBlank()
                            ? null
                            : secretCipher.decrypt(target.signingSecretEncrypted());
            String body = payloadSupport.buildBody(eventType, deliveryId, contentId, slug, urls);
            result =
                    purgeClient.send(
                            target.webhookUrl(),
                            secret,
                            eventType,
                            deliveryId,
                            body,
                            target.timeoutSeconds(),
                            target.maxAttempts());
        } catch (RuntimeException e) {
            result = new CdnPurgeResult(false, 0, null, "발송 준비 실패: " + e.getMessage(), 0L);
        }
        try {
            cdnPurgeMapper.insertPurgeLog(
                    new CdnPurgeLogInsertInternalRequest(
                            target.id(),
                            target.name(),
                            eventType,
                            contentId,
                            deliveryId,
                            payloadSupport.urlsJson(urls),
                            result.success(),
                            result.attempts(),
                            result.httpStatus(),
                            result.errorMessage(),
                            result.elapsedMs(),
                            "worker"));
        } catch (RuntimeException e) {
            log.warn("[CDN-PURGE] 이력 저장 실패 target={}: {}", target.name(), e.getMessage());
        }
        log.info(
                "[CDN-PURGE] event={} target={} success={} attempts={}",
                eventType, target.name(), result.success(), result.attempts());
    }

    private String slugOf(ContentDeployInternalResponse event, Long contentId) {
        Map<String, Object> payload = event.payload();
        if (payload != null && payload.get("slug") instanceof String slug && !slug.isBlank()) {
            return slug;
        }
        if (contentId == null) {
            return null;
        }
        try {
            return cdnPurgeMapper.selectContentSlug(contentId);
        } catch (RuntimeException e) {
            return null;
        }
    }
}
