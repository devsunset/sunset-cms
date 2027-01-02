package com.sunset.cms.common.cdn;

/**
 * CDN purge 웹훅 발송 결과. 재시도를 모두 마친 최종 상태만 담는다.
 *
 * @param success 2xx 응답을 받았는지 여부
 * @param attempts 실제 발송 시도 횟수(1 이상)
 * @param httpStatus 마지막 HTTP 상태 코드. 연결 실패면 null
 * @param errorMessage 실패 사유 요약(성공이면 null). 응답 본문은 담지 않는다
 * @param elapsedMs 전체 소요 시간(재시도 대기 포함)
 */
public record CdnPurgeResult(
        boolean success, int attempts, Integer httpStatus, String errorMessage, long elapsedMs) {}
