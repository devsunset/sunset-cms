package com.sunset.cms.author.site.quality.service.support;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * ExternalUrlBatchChecker 클래스.
 *
 * 외부 주소 목록을 동시성 제한과 전체 시간 상한을 두고 일괄 확인한다.
 */
@Component
public class ExternalUrlBatchChecker {

    private final ExternalLinkChecker externalLinkChecker;
    private final int externalConcurrency;
    private final int externalPerHostConcurrency;
    private final int externalOverallTimeoutSeconds;

    public ExternalUrlBatchChecker(
            ExternalLinkChecker externalLinkChecker,
            @Value("${cms.quality-check.external.concurrency:8}") int externalConcurrency,
            @Value("${cms.quality-check.external.per-host-concurrency:2}") int externalPerHostConcurrency,
            @Value("${cms.quality-check.external.overall-timeout-seconds:120}") int externalOverallTimeoutSeconds) {
        this.externalLinkChecker = externalLinkChecker;
        this.externalConcurrency = Math.max(1, externalConcurrency);
        this.externalPerHostConcurrency = Math.max(1, externalPerHostConcurrency);
        this.externalOverallTimeoutSeconds = Math.max(10, externalOverallTimeoutSeconds);
    }

    /** 동시성 제한(전체·호스트별)과 전체 시간 상한을 두고 외부 주소를 확인한다. */
    public Map<String, ExternalLinkChecker.Result> checkExternalUrls(List<String> urls) {
        Map<String, ExternalLinkChecker.Result> results = new ConcurrentHashMap<>();
        Map<String, Semaphore> hostSemaphores = new ConcurrentHashMap<>();
        ExecutorService executor = Executors.newFixedThreadPool(externalConcurrency);
        try {
            Map<String, Future<?>> futures = new LinkedHashMap<>();
            for (String url : urls) {
                futures.put(url, executor.submit(() -> {
                    Semaphore semaphore = hostSemaphores.computeIfAbsent(
                            hostOf(url), key -> new Semaphore(externalPerHostConcurrency));
                    boolean acquired = false;
                    try {
                        semaphore.acquire();
                        acquired = true;
                        results.put(url, externalLinkChecker.check(url));
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        results.put(url, new ExternalLinkChecker.Result(
                                ExternalLinkChecker.WARNING, null, "검사 시간 상한을 넘어 확인하지 못했습니다."));
                    } finally {
                        if (acquired) {
                            semaphore.release();
                        }
                    }
                }));
            }
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(externalOverallTimeoutSeconds);
            for (Map.Entry<String, Future<?>> entry : futures.entrySet()) {
                long remainingMillis = TimeUnit.NANOSECONDS.toMillis(deadline - System.nanoTime());
                try {
                    entry.getValue().get(Math.max(0, remainingMillis), TimeUnit.MILLISECONDS);
                } catch (TimeoutException e) {
                    entry.getValue().cancel(true);
                    results.putIfAbsent(entry.getKey(), new ExternalLinkChecker.Result(
                            ExternalLinkChecker.WARNING, null, "검사 시간 상한을 넘어 확인하지 못했습니다."));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    results.putIfAbsent(entry.getKey(), new ExternalLinkChecker.Result(
                            ExternalLinkChecker.WARNING, null, "검사가 중단되어 확인하지 못했습니다."));
                } catch (Exception e) {
                    results.putIfAbsent(entry.getKey(), new ExternalLinkChecker.Result(
                            ExternalLinkChecker.WARNING, null, "검사 중 오류로 확인하지 못했습니다."));
                }
            }
        } finally {
            executor.shutdownNow();
        }
        return results;
    }


    private static String hostOf(String url) {
        try {
            String host = java.net.URI.create(url).getHost();
            return host == null ? url : host.toLowerCase(java.util.Locale.ROOT);
        } catch (IllegalArgumentException e) {
            return url;
        }
    }

    public QualityIssue issueOf(QualityIssue pending, String url, ExternalLinkChecker.Result result) {
        if (result == null || ExternalLinkChecker.OK.equals(result.outcome())) {
            return null;
        }
        boolean broken = ExternalLinkChecker.BROKEN.equals(result.outcome());
        String ruleCode = broken ? "LINK_BROKEN_EXTERNAL"
                : ExternalLinkChecker.BLOCKED.equals(result.outcome()) ? "LINK_EXTERNAL_BLOCKED"
                : "LINK_EXTERNAL_WARNING";
        String guidance = broken
                ? "주소가 바뀌었거나 페이지가 사라졌습니다. 새 주소로 바꾸거나 링크를 삭제하세요."
                : "공개 화면에서 직접 열어 확인한 뒤, 필요하면 주소를 바꾸세요.";
        QualityIssue issue = broken
                ? QualityIssue.error(pending.blockId(), pending.blockType(), ruleCode, url, result.detail(), guidance)
                : QualityIssue.warning(pending.blockId(), pending.blockType(), ruleCode, url, result.detail(), guidance);
        return issue.withHttpStatus(result.httpStatus());
    }

}
