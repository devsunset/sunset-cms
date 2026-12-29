package com.sunset.cms.author.stat.asset.service;

import com.sunset.cms.author.stat.asset.dto.response.AdminAssetMimeStatsResponse;

import com.sunset.cms.author.stat.asset.dto.response.AdminStatsLabelCountResponse;

import com.sunset.cms.author.dashboard.mapper.DashboardMapper;
import com.sunset.cms.author.stat.asset.mapper.AssetStatsMapper;
import com.sunset.cms.author.stat.asset.dto.response.AdminAssetsStatsOverviewResponse;
import com.sunset.cms.author.stat.asset.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * AssetStatsService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class AssetStatsService {

    private static final ZoneId STAT_ZONE = ZoneId.of("Asia/Seoul");
    private static final int MAX_RANGE_DAYS = 400;
    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    private final AssetStatsMapper assetStatsMapper;
    private final DashboardMapper dashboardMapper;

    @Transactional(readOnly = true)
    public AdminAssetsStatsOverviewResponse overview(UserPrincipal principal, LocalDate from, LocalDate to) {
        DateRange range = normalizeRange(from, to);
        AssetScope scope = resolveAssetScope(principal);
        List<AdminStatsDailyCountResponse> uploadedDaily = fillMissingDaysWithZero(
                range.from(),
                range.to(),
                AdminStatsDailyCountResponse.fromList(assetStatsMapper.selectAssetsUploadedDaily(scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to())));
        List<AdminStatsDailyCountResponse> trashedDaily = fillMissingDaysWithZero(
                range.from(),
                range.to(),
                AdminStatsDailyCountResponse.fromList(assetStatsMapper.selectAssetsTrashedDaily(scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to())));

        return new AdminAssetsStatsOverviewResponse(
                assetStatsMapper.countAssetsUploadedBetween(scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to()),
                assetStatsMapper.countAssetsTrashedBetween(scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to()),
                assetStatsMapper.countActiveAssets(scope.superAdmin(), scope.assetGroupCode()),
                assetStatsMapper.sumAssetFileSizeBytes(scope.superAdmin(), scope.assetGroupCode()),
                assetStatsMapper.countImageAssets(scope.superAdmin(), scope.assetGroupCode()),
                uploadedDaily,
                trashedDaily,
                Objects.requireNonNullElse(
                        AdminStatsLabelCountResponse.fromList(assetStatsMapper.selectAssetMimeDistribution(scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to())),
                        List.of()),
                Objects.requireNonNullElse(
                        AdminStatsLabelCountResponse.fromList(assetStatsMapper.selectContentTemplateUsageDistribution(
                                scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to())),
                        List.of()),
                Objects.requireNonNullElse(
                        AdminStatsLabelCountResponse.fromList(assetStatsMapper.selectContentTaxonomyGroupUsageDistribution(
                                scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to())),
                        List.of()),
                Objects.requireNonNullElse(
                        AdminAssetMimeStatsResponse.fromList(assetStatsMapper.selectAssetMimeRows(scope.superAdmin(), scope.assetGroupCode(), range.from(), range.to())),
                        List.of()));
    }

    private DateRange normalizeRange(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(STAT_ZONE);
        LocalDate safeTo = today;
        if (to != null && !to.isAfter(today)) {
            safeTo = to;
        }
        LocalDate safeFrom = from == null ? safeTo.minusDays(6) : from;
        if (safeTo.isBefore(safeFrom)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "to는 from 이상이어야 합니다.");
        }
        long spanDays = ChronoUnit.DAYS.between(safeFrom, safeTo) + 1L;
        if (spanDays > MAX_RANGE_DAYS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "조회 기간은 최대 " + MAX_RANGE_DAYS + "일까지 가능합니다.");
        }
        return new DateRange(safeFrom, safeTo);
    }

    private static List<AdminStatsDailyCountResponse> fillMissingDaysWithZero(
            LocalDate from, LocalDate toInclusive, List<AdminStatsDailyCountResponse> rows) {
        Map<LocalDate, Long> byDate = new LinkedHashMap<>();
        List<AdminStatsDailyCountResponse> safeRows = rows != null ? rows : List.of();
        for (AdminStatsDailyCountResponse row : safeRows) {
            if (row.statDate() != null) {
                byDate.put(row.statDate(), row.count() == null ? 0L : row.count());
            }
        }
        List<AdminStatsDailyCountResponse> out = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(toInclusive); date = date.plusDays(1)) {
            out.add(new AdminStatsDailyCountResponse(date, byDate.getOrDefault(date, 0L)));
        }
        return out;
    }

    private AssetScope resolveAssetScope(UserPrincipal principal) {
        if (principal == null || principal.userId() == null || principal.userId().isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        boolean superAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        if (superAdmin) {
            return new AssetScope(true, null);
        }
        String assetGroupCode = dashboardMapper.selectDashboardAssetGroupCodeForUser(principal.userId());
        if (assetGroupCode == null || assetGroupCode.isBlank()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "사용자 그룹 정보를 확인할 수 없습니다.");
        }
        return new AssetScope(false, assetGroupCode);
    }

    private record DateRange(LocalDate from, LocalDate to) {}

    private record AssetScope(boolean superAdmin, String assetGroupCode) {}
}
