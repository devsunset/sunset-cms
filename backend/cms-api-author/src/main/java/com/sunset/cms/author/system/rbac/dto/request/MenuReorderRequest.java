package com.sunset.cms.author.system.rbac.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/**
 * MenuReorderRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record MenuReorderRequest(
        @NotBlank String groupLabel,
        @NotEmpty List<@NotNull Long> menuIdsInOrder) {}
