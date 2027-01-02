package com.sunset.cms.author.site.cdn.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.site.cdn.dto.request.CdnPurgeLogInsertInternalRequest;
import com.sunset.cms.author.site.cdn.dto.request.CdnPurgeRequest;
import com.sunset.cms.author.site.cdn.dto.request.CdnTargetUpsertRequest;
import com.sunset.cms.author.site.cdn.dto.request.CdnTargetWriteInternalRequest;
import com.sunset.cms.author.site.cdn.dto.response.CdnPurgeLogInternalResponse;
import com.sunset.cms.author.site.cdn.dto.response.CdnPurgeLogResponse;
import com.sunset.cms.author.site.cdn.dto.response.CdnTargetInternalResponse;
import com.sunset.cms.author.site.cdn.dto.response.CdnTargetResponse;
import com.sunset.cms.author.site.cdn.mapper.CdnMapper;
import com.sunset.cms.common.cdn.CdnPurgeClient;
import com.sunset.cms.common.cdn.CdnPurgePayloadSupport;
import com.sunset.cms.common.cdn.CdnPurgeResult;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.security.SecretCipher;
import com.sunset.cms.infra.security.UserPrincipal;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * CDN purge 대상 관리와 수동·테스트·재발송.
 *
 * <p>발행 시 자동 발송은 Worker가 발행 후처리 큐에서 수행하고, 이 서비스는 설정 화면의
 * 수동 발송과 실패 재발송을 맡는다. 모든 발송은 이력에 남는다.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CdnPurgeService {

    private static final Set<String> PROVIDERS =
            Set.of("GENERIC", "CLOUDFLARE", "CLOUDFRONT", "FASTLY", "AKAMAI");

    private final CdnMapper cdnMapper;
    private final CdnPurgeClient purgeClient;
    private final CdnPurgePayloadSupport payloadSupport;
    private final SecretCipher secretCipher;
    private final ObjectMapper objectMapper = new ObjectMapper();

    /** 대상 목록 조회. */
    @Transactional(readOnly = true)
    public List<CdnTargetResponse> listTargets() {
        return cdnMapper.selectTargets().stream().map(CdnTargetResponse::from).toList();
    }

    /** 대상 등록. 서명 키는 암호화해 저장한다. */
    @Transactional
    public CdnTargetResponse createTarget(CdnTargetUpsertRequest request, Authentication authentication) {
        validateTarget(request);
        Long id =
                cdnMapper.insertTarget(
                        writeRequest(null, request, resolveSecret(request, null), authentication));
        return CdnTargetResponse.from(mustFindTarget(id));
    }

    /** 대상 수정. 서명 키가 비어 있으면 기존 값을 유지한다. */
    @Transactional
    public CdnTargetResponse updateTarget(
            long id, CdnTargetUpsertRequest request, Authentication authentication) {
        CdnTargetInternalResponse existing = mustFindTarget(id);
        validateTarget(request);
        cdnMapper.updateTarget(
                writeRequest(id, request, resolveSecret(request, existing), authentication));
        return CdnTargetResponse.from(mustFindTarget(id));
    }

    /** 대상 삭제. 발송 이력은 대상 이름 스냅샷과 함께 남는다. */
    @Transactional
    public void deleteTarget(long id) {
        mustFindTarget(id);
        cdnMapper.deleteTarget(id);
    }

    /** 최근 발송 이력 조회. */
    @Transactional(readOnly = true)
    public List<CdnPurgeLogResponse> listLogs(int limit) {
        int safeLimit = Math.max(1, Math.min(200, limit));
        return cdnMapper.selectRecentPurgeLogs(safeLimit).stream()
                .map(row -> CdnPurgeLogResponse.from(row, parseUrls(row.urlsJson())))
                .toList();
    }

    /** 특정 대상에 테스트 웹훅을 보낸다(활성 여부와 무관하게 설정 검증용). */
    public CdnPurgeLogResponse sendTest(long targetId, Authentication authentication) {
        CdnTargetInternalResponse target = mustFindTarget(targetId);
        List<String> urls = payloadSupport.urlsFor(target.publicBaseUrl(), List.of("/"));
        return dispatch(target, "TEST", null, null, urls, authentication);
    }

    /** 활성화된 모든 대상에 수동 purge를 보낸다. */
    public List<CdnPurgeLogResponse> purgeManually(
            CdnPurgeRequest request, Authentication authentication) {
        List<CdnTargetInternalResponse> targets =
                cdnMapper.selectTargets().stream().filter(CdnTargetInternalResponse::enabled).toList();
        if (targets.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "활성화된 CDN 대상이 없습니다. 대상을 등록하고 활성화하세요.");
        }
        List<String> paths = resolvePaths(request);
        return targets.stream()
                .map(target -> dispatch(
                        target,
                        "MANUAL_PURGE",
                        null,
                        request == null ? null : request.slug(),
                        payloadSupport.urlsFor(target.publicBaseUrl(), paths),
                        authentication))
                .toList();
    }

    /** 실패한 발송 이력을 같은 대상·URL로 재발송한다. */
    public CdnPurgeLogResponse resend(long logId, Authentication authentication) {
        CdnPurgeLogInternalResponse logRow = cdnMapper.selectPurgeLogById(logId);
        if (logRow == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "발송 이력을 찾을 수 없습니다.");
        }
        if (logRow.targetId() == null) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "대상이 삭제된 이력은 재발송할 수 없습니다.");
        }
        CdnTargetInternalResponse target = mustFindTarget(logRow.targetId());
        return dispatch(
                target,
                logRow.eventType(),
                logRow.contentId(),
                null,
                parseUrls(logRow.urlsJson()),
                authentication);
    }

    private CdnPurgeLogResponse dispatch(
            CdnTargetInternalResponse target,
            String eventType,
            Long contentId,
            String slug,
            List<String> urls,
            Authentication authentication) {
        String deliveryId = UUID.randomUUID().toString();
        String body = payloadSupport.buildBody(eventType, deliveryId, contentId, slug, urls);
        String secret = decryptSecret(target);
        CdnPurgeResult result =
                purgeClient.send(
                        target.webhookUrl(),
                        secret,
                        eventType,
                        deliveryId,
                        body,
                        target.timeoutSeconds(),
                        target.maxAttempts());
        String actor = actorUserId(authentication);
        cdnMapper.insertPurgeLog(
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
                        actor));
        log.info(
                "[CDN-PURGE] manual dispatch target={} event={} success={} attempts={}",
                target.name(), eventType, result.success(), result.attempts());
        return new CdnPurgeLogResponse(
                null, target.id(), target.name(), eventType, contentId, deliveryId, urls,
                result.success(), result.attempts(), result.httpStatus(), result.errorMessage(),
                result.elapsedMs(), actor, null);
    }

    private List<String> resolvePaths(CdnPurgeRequest request) {
        if (request != null && request.paths() != null && !request.paths().isEmpty()) {
            return request.paths().stream()
                    .filter(path -> path != null && !path.isBlank())
                    .map(path -> path.trim().startsWith("/") ? path.trim() : "/" + path.trim())
                    .distinct()
                    .toList();
        }
        return payloadSupport.pathsForSlug(request == null ? null : request.slug());
    }

    private String decryptSecret(CdnTargetInternalResponse target) {
        if (target.signingSecretEncrypted() == null || target.signingSecretEncrypted().isBlank()) {
            return null;
        }
        try {
            return secretCipher.decrypt(target.signingSecretEncrypted());
        } catch (IllegalStateException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, e.getMessage());
        }
    }

    private String resolveSecret(
            CdnTargetUpsertRequest request, CdnTargetInternalResponse existing) {
        if (request.clearSigningSecret()) {
            return null;
        }
        if (request.signingSecret() == null || request.signingSecret().isBlank()) {
            return existing == null ? null : existing.signingSecretEncrypted();
        }
        try {
            return secretCipher.encrypt(request.signingSecret().trim());
        } catch (IllegalStateException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, e.getMessage());
        }
    }

    private CdnTargetWriteInternalRequest writeRequest(
            Long id,
            CdnTargetUpsertRequest request,
            String encryptedSecret,
            Authentication authentication) {
        return new CdnTargetWriteInternalRequest(
                id,
                request.name().trim(),
                request.provider().trim().toUpperCase(java.util.Locale.ROOT),
                request.webhookUrl().trim(),
                blankToNull(request.publicBaseUrl()),
                encryptedSecret,
                request.enabled(),
                request.timeoutSeconds(),
                request.maxAttempts(),
                actorUserId(authentication));
    }

    private void validateTarget(CdnTargetUpsertRequest request) {
        if (!PROVIDERS.contains(request.provider().trim().toUpperCase(java.util.Locale.ROOT))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 CDN 종류입니다.");
        }
        validateUrl(request.webhookUrl(), "웹훅 URL");
        if (request.publicBaseUrl() != null && !request.publicBaseUrl().isBlank()) {
            validateUrl(request.publicBaseUrl(), "공개 기준 URL");
        }
    }

    private static void validateUrl(String raw, String label) {
        URI uri;
        try {
            uri = URI.create(raw.trim());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, label + " 형식이 올바르지 않습니다.");
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) && !"http".equalsIgnoreCase(uri.getScheme())
                || uri.getHost() == null) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, label + "은 http 또는 https URL이어야 합니다.");
        }
    }

    private CdnTargetInternalResponse mustFindTarget(long id) {
        CdnTargetInternalResponse target = cdnMapper.selectTargetById(id);
        if (target == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "CDN 대상을 찾을 수 없습니다.");
        }
        return target;
    }

    private List<String> parseUrls(String urlsJson) {
        if (urlsJson == null || urlsJson.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(urlsJson, new TypeReference<List<String>>() {});
        } catch (IOException e) {
            return List.of();
        }
    }

    private static String actorUserId(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            return principal.userId();
        }
        return null;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
