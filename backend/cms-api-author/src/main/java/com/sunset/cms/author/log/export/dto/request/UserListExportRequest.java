package com.sunset.cms.author.log.export.dto.request;

import com.sunset.cms.author.log.export.model.ExportDownloadMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

/**
 * UserListExportRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record UserListExportRequest(
    @NotBlank
    @Size(max = 2000)
        String reason,
    @NotNull
        ExportDownloadMode mode,
        Integer page,
        Integer pageSize,
        String userIdExact,
        String userId,
        String email,
        String accountStatus,
        String roleName,
        String username,
        String department,
        Long departmentId,
        String departmentCode,
        String departmentName,
        String phone,
        OffsetDateTime createdFrom,
        OffsetDateTime createdTo,
        OffsetDateTime lastLoginFrom,
        OffsetDateTime lastLoginTo,
        OffsetDateTime validPeriodFrom,
        OffsetDateTime validPeriodTo) {
}
