package com.sunset.cms.author.geo.controller;

import com.sunset.cms.author.geo.dto.request.GeoRequests.CitationQueryRequest;
import com.sunset.cms.author.geo.dto.request.GeoRequests.CitationRecordRequest;
import com.sunset.cms.author.geo.dto.response.GeoResponses.CitationDashboardResponse;
import com.sunset.cms.author.geo.dto.response.GeoResponses.CitationImportResponse;
import com.sunset.cms.author.geo.dto.response.GeoResponses.CitationQueryResponse;
import com.sunset.cms.author.geo.dto.response.GeoResponses.CitationRecordResponse;
import com.sunset.cms.author.geo.service.GeoCitationService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * GEO AI 인용 추적 API. 베이스 {@code /api/admin/geo}.
 * 권한: GEO_CITATION READ/CREATE/UPDATE/DELETE.
 */
@Tag(name = "GEO Citation", description = "AI 인용 질의 세트·기록·대시보드 API")
@RestController
@RequestMapping("/api/admin/geo")
@RequiredArgsConstructor
public class GeoCitationController {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final GeoCitationService geoCitationService;

    @Operation(summary = "인용 질의 세트 목록")
    @GetMapping("/citation-queries")
    @PreAuthorize("@perm.has('GEO_CITATION','READ')")
    public ResponseEntity<ApiResponse<List<CitationQueryResponse>>> listQueries() {
        return ResponseEntity.ok(ApiResponse.ok(geoCitationService.listQueries()));
    }

    @Operation(summary = "인용 질의 등록")
    @PostMapping("/citation-queries")
    @PreAuthorize("@perm.has('GEO_CITATION','CREATE')")
    public ResponseEntity<ApiResponse<CitationQueryResponse>> createQuery(
            @Valid @RequestBody CitationQueryRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                geoCitationService.createQuery(request, actor(principal))));
    }

    @Operation(summary = "인용 질의 수정")
    @PutMapping("/citation-queries/{id}")
    @PreAuthorize("@perm.has('GEO_CITATION','UPDATE')")
    public ResponseEntity<ApiResponse<CitationQueryResponse>> updateQuery(
            @PathVariable long id,
            @Valid @RequestBody CitationQueryRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                geoCitationService.updateQuery(id, request, actor(principal))));
    }

    @Operation(summary = "인용 질의 삭제")
    @DeleteMapping("/citation-queries/{id}")
    @PreAuthorize("@perm.has('GEO_CITATION','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteQuery(@PathVariable long id) {
        geoCitationService.deleteQuery(id);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "인용 기록 목록", description = "engine/from/to 필터. from/to는 ISO 일시 또는 yyyy-MM-dd")
    @GetMapping("/citations")
    @PreAuthorize("@perm.has('GEO_CITATION','READ')")
    public ResponseEntity<ApiResponse<List<CitationRecordResponse>>> listRecords(
            @RequestParam(required = false) String engine,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(defaultValue = "100") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(geoCitationService.listRecords(
                engine, parseBoundary(from, false), parseBoundary(to, true), limit)));
    }

    @Operation(summary = "인용 기록 등록(수동)")
    @PostMapping("/citations")
    @PreAuthorize("@perm.has('GEO_CITATION','CREATE')")
    public ResponseEntity<ApiResponse<CitationRecordResponse>> createRecord(
            @Valid @RequestBody CitationRecordRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                geoCitationService.createRecord(request, actor(principal))));
    }

    @Operation(summary = "인용 기록 삭제")
    @DeleteMapping("/citations/{id}")
    @PreAuthorize("@perm.has('GEO_CITATION','DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteRecord(@PathVariable long id) {
        geoCitationService.deleteRecord(id);
        return ResponseEntity.ok(ApiResponse.ok());
    }

    @Operation(summary = "인용 기록 CSV 가져오기",
            description = "Content-Type text/csv, 헤더 engine,queryText,contentId,cited,citedUrl,checkedAt,note")
    @PostMapping(value = "/citations/import", consumes = {"text/csv", MediaType.TEXT_PLAIN_VALUE})
    @PreAuthorize("@perm.has('GEO_CITATION','CREATE')")
    public ResponseEntity<ApiResponse<CitationImportResponse>> importCsv(
            @RequestBody String csv,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                geoCitationService.importCsv(csv, actor(principal))));
    }

    @Operation(summary = "인용 대시보드", description = "최근 days일 엔진별·일자별 인용률")
    @GetMapping("/citations/dashboard")
    @PreAuthorize("@perm.has('GEO_CITATION','READ')")
    public ResponseEntity<ApiResponse<CitationDashboardResponse>> dashboard(
            @RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok(ApiResponse.ok(geoCitationService.dashboard(days)));
    }

    /**
     * from/to 경계 해석. 날짜만 오면 from은 그날 자정, to는 다음 날 자정
     * (미만 비교)으로 잡아 해당 날짜를 포함한다.
     */
    static OffsetDateTime parseBoundary(String raw, boolean endExclusive) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim();
        try {
            return OffsetDateTime.parse(s);
        } catch (DateTimeParseException ignored) {
            // 날짜 형식으로 재시도
        }
        try {
            LocalDate date = LocalDate.parse(s);
            return (endExclusive ? date.plusDays(1) : date)
                    .atStartOfDay(SEOUL).toOffsetDateTime();
        } catch (DateTimeParseException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "날짜 형식이 올바르지 않습니다(ISO 일시 또는 yyyy-MM-dd): " + raw);
        }
    }

    private static String actor(UserPrincipal principal) {
        return principal != null ? principal.userId() : null;
    }
}
