package com.sunset.cms.author.site.geo.exception;

import com.sunset.cms.common.dto.response.ApiResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * {@link GeoApiException} 전용 핸들러.
 *
 * <p>공통 {@code GlobalExceptionHandler}의 포괄 {@code Exception} 핸들러보다
 * 먼저 선택되도록 최우선 순위를 둔다. 응답 형식은 기존 ApiResponse 규약을
 * 그대로 따르고 코드만 GEO 전용 코드로 구분한다.</p>
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
@Slf4j
public class GeoExceptionHandler {

    @ExceptionHandler(GeoApiException.class)
    public ResponseEntity<ApiResponse<Void>> handleGeoApiException(GeoApiException ex) {
        log.warn("GEO API exception: code={}, message={}", ex.getCode(), ex.getMessage());
        return ResponseEntity
                .status(ex.getHttpStatus().value())
                .body(ApiResponse.error(ex.getCode(), ex.getMessage()));
    }
}
