package com.sunset.cms.common.cdn;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.Duration;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * CDN purge 웹훅 발송 클라이언트(Author 수동 발송·Worker 발행 후처리 공용).
 *
 * <p>서명은 Stripe 방식과 같은 {@code HMAC-SHA256("{timestamp}.{body}")}이며
 * {@code X-Sunset-Cdn-Signature: t={timestamp},v1={hex}} 헤더로 보낸다.
 * 수신 측은 타임스탬프 허용 오차(권장 5분)와 서명을 함께 검증해 재전송 공격을 막는다.
 * 5xx·연결 실패만 지수 백오프로 재시도하고 4xx는 설정 오류로 보고 즉시 실패 처리한다.</p>
 */
@Component
@Slf4j
public class CdnPurgeClient {

    public static final String EVENT_HEADER = "X-Sunset-Cdn-Event";
    public static final String DELIVERY_HEADER = "X-Sunset-Cdn-Delivery";
    public static final String SIGNATURE_HEADER = "X-Sunset-Cdn-Signature";

    private static final long BASE_BACKOFF_MS = 500L;
    private static final long MAX_BACKOFF_MS = 8_000L;

    private final HttpClient httpClient =
            HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(5))
                    .followRedirects(HttpClient.Redirect.NEVER)
                    .build();

    /**
     * 웹훅을 발송한다. 예외를 던지지 않고 결과를 반환하므로 호출자는 로그만 남기면 된다.
     *
     * @param webhookUrl 수신 URL(https 권장, http는 로컬·사설망 수신기용으로 허용)
     * @param signingSecret HMAC 서명 키(복호화된 평문). 비어 있으면 서명 헤더 없이 보낸다
     * @param eventType 이벤트 종류(예: CONTENT_PUBLISHED, MANUAL_PURGE, TEST)
     * @param deliveryId 발송 식별자(수신 측 멱등 처리용)
     * @param jsonBody 요청 본문 JSON
     * @param timeoutSeconds 시도당 타임아웃(초)
     * @param maxAttempts 최대 시도 횟수(1~5로 제한)
     */
    public CdnPurgeResult send(
            String webhookUrl,
            String signingSecret,
            String eventType,
            String deliveryId,
            String jsonBody,
            int timeoutSeconds,
            int maxAttempts) {
        long started = System.nanoTime();
        int attemptsLimit = Math.max(1, Math.min(5, maxAttempts));
        int timeout = Math.max(1, Math.min(30, timeoutSeconds));
        Integer lastStatus = null;
        String lastError = null;
        for (int attempt = 1; attempt <= attemptsLimit; attempt++) {
            try {
                HttpRequest.Builder builder =
                        HttpRequest.newBuilder()
                                .uri(URI.create(webhookUrl))
                                .timeout(Duration.ofSeconds(timeout))
                                .header("Content-Type", "application/json")
                                .header(EVENT_HEADER, eventType)
                                .header(DELIVERY_HEADER, deliveryId)
                                .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8));
                if (signingSecret != null && !signingSecret.isBlank()) {
                    long timestamp = System.currentTimeMillis() / 1000L;
                    builder.header(
                            SIGNATURE_HEADER,
                            "t=" + timestamp + ",v1=" + sign(signingSecret, timestamp, jsonBody));
                }
                HttpResponse<String> response =
                        httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
                lastStatus = response.statusCode();
                if (lastStatus >= 200 && lastStatus < 300) {
                    return new CdnPurgeResult(true, attempt, lastStatus, null, elapsedMs(started));
                }
                lastError = "웹훅 수신기가 HTTP " + lastStatus + "를 반환했습니다.";
                if (lastStatus < 500) {
                    // 4xx는 URL·인증 등 설정 오류라 재시도해도 같은 결과다.
                    return new CdnPurgeResult(false, attempt, lastStatus, lastError, elapsedMs(started));
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return new CdnPurgeResult(
                        false, attempt, lastStatus, "발송이 중단됐습니다.", elapsedMs(started));
            } catch (RuntimeException | java.io.IOException e) {
                lastError = "웹훅 발송 실패: " + safeMessage(e);
            }
            if (attempt < attemptsLimit && !sleepBackoff(attempt)) {
                return new CdnPurgeResult(
                        false, attempt, lastStatus, "발송이 중단됐습니다.", elapsedMs(started));
            }
        }
        log.warn(
                "[CDN-PURGE] delivery failed event={} deliveryId={} attempts={} status={}",
                eventType,
                deliveryId,
                attemptsLimit,
                lastStatus);
        return new CdnPurgeResult(false, attemptsLimit, lastStatus, lastError, elapsedMs(started));
    }

    /** 서명 값 계산. 수신 측 검증 예제와 같은 규칙이라 테스트에서 고정한다. */
    public static String sign(String signingSecret, long timestampSeconds, String jsonBody) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw =
                    mac.doFinal(
                            (timestampSeconds + "." + jsonBody).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(raw);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("웹훅 서명 계산에 실패했습니다.", e);
        }
    }

    private static boolean sleepBackoff(int attempt) {
        long backoff = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS << (attempt - 1));
        try {
            Thread.sleep(backoff);
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private static long elapsedMs(long startedNanos) {
        return (System.nanoTime() - startedNanos) / 1_000_000L;
    }

    private static String safeMessage(Exception e) {
        String message = e.getMessage();
        if (message == null || message.isBlank()) {
            return e.getClass().getSimpleName();
        }
        return message.length() > 300 ? message.substring(0, 300) : message;
    }
}
