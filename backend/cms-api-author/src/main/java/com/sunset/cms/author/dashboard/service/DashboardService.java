package com.sunset.cms.author.dashboard.service;

import com.sunset.cms.author.asset.dto.response.AssetFacetItemResponse;
import com.sunset.cms.author.asset.dto.response.AssetUploadedDateRangeBucketResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardAssetOverviewResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardAssetFacetsResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardContentOverviewResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardContentTaxonomyOverviewResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardContentTemplateOverviewResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardDailyCountResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardLabelCountResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardOverviewResponse;
import com.sunset.cms.author.dashboard.dto.response.DashboardUserBreakdownResponse;
import com.sunset.cms.author.dashboard.mapper.DashboardMapper;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import com.sunset.cms.author.content.deploy.dto.row.DeployStatusCountRow;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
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
 * DashboardService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final int MAX_RANGE_DAYS = 400;
    private static final ZoneId STAT_ZONE = ZoneId.of("Asia/Seoul");
    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    private static final String ASSET_OTHER = "OTHER";
    private static final String ASSET_NO_EXTENSION = "NO_EXT";
    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String STATUS_DRAFT = "DRAFT";

    private static final List<String> DASHBOARD_ACCOUNT_STATUSES =
            List.of(STATUS_ACTIVE, "DORMANT", "SUSPENDED", "WITHDRAWN", "LOCKED");
    private static final List<String> DASHBOARD_ROLE_IDS =
            List.of("SUPER_ADMIN", "EDITOR", "REVIEWER", "AUTHOR", "VIEWER");

    private static final Map<String, String> ACCOUNT_STATUS_LABELS = Map.ofEntries(
            Map.entry(STATUS_ACTIVE, "활성 (ACTIVE)"),
            Map.entry("DORMANT", "휴면 (DORMANT)"),
            Map.entry("SUSPENDED", "정지 (SUSPENDED)"),
            Map.entry("WITHDRAWN", "탈퇴 (WITHDRAWN)"),
            Map.entry("LOCKED", "잠금 (LOCKED)"));

    private static final Map<String, String> ROLE_ID_LABELS = Map.ofEntries(
            Map.entry("SUPER_ADMIN", "최고 관리자"),
            Map.entry("EDITOR", "편집자"),
            Map.entry("REVIEWER", "검토자"),
            Map.entry("AUTHOR", "작성자"),
            Map.entry("VIEWER", "열람자"));

    private final DashboardMapper dashboardMapper;
    
    private record AssetScope(boolean superAdmin, String assetGroupCode) {}

    @SuppressWarnings("java:S6809")
    @Transactional(readOnly = true)
    public DashboardOverviewResponse dashboardOverview(UserPrincipal principal) {
        LocalDate to = capToInclusive(LocalDate.now(STAT_ZONE));
        LocalDate from = to.minusDays(6);
        return new DashboardOverviewResponse(
                assetOverview(principal),
                contentOverview(),
                usersBreakdown(),
                deployQueueSummary(),
                myDeployRequestsTotal(principal),
                inboxUnreadCount(principal),
                contentTemplateOverview(),
                contentTaxonomyOverview(),
                contentCreatedDaily(from, to),
                assetsRegisteredDaily(principal, from, to),
                contentViewsDaily(from, to));
    }

    private DashboardAssetOverviewResponse assetOverview(UserPrincipal principal) {
        AssetScope scope = resolveAssetScope(principal);
        List<AssetFacetItemResponse> approval =
                Objects.requireNonNullElse(
                        AssetFacetItemResponse.fromList(dashboardMapper.selectDashboardFacetApproval(scope.superAdmin(), scope.assetGroupCode())), List.of());
        List<AssetFacetItemResponse> fileTypes =
                Objects.requireNonNullElse(
                        AssetFacetItemResponse.fromList(dashboardMapper.selectDashboardFacetFileType(scope.superAdmin(), scope.assetGroupCode())), List.of());
        List<AssetFacetItemResponse> mimeTop = buildMimeTopNWithOther(scope.superAdmin(), scope.assetGroupCode());
        List<AssetFacetItemResponse> extensionTop = buildFileExtensionTopNWithOther(scope.superAdmin(), scope.assetGroupCode());
        List<AssetUploadedDateRangeBucketResponse> buckets = buildUploadedDateBuckets(scope.superAdmin(), scope.assetGroupCode());
        long total = dashboardMapper.countDashboardAssets(scope.superAdmin(), scope.assetGroupCode());
        return new DashboardAssetOverviewResponse(
                new DashboardAssetFacetsResponse(approval, fileTypes, mimeTop, buckets, extensionTop), total);
    }

    private List<AssetFacetItemResponse> buildMimeTopNWithOther(boolean superAdmin, String assetGroupCode) {
        List<AssetFacetItemResponse> top =
                Objects.requireNonNullElse(
                        AssetFacetItemResponse.fromList(dashboardMapper.selectDashboardFacetMimeTopN(superAdmin, assetGroupCode, 5)), List.of());
        long total = dashboardMapper.countDashboardAssets(superAdmin, assetGroupCode);
        long topSum = top.stream().mapToLong(r -> r.count() == null ? 0L : r.count()).sum();
        long other = Math.max(0, total - topSum);
        List<AssetFacetItemResponse> out = new ArrayList<>(top);
        if (other > 0) {
            out.add(new AssetFacetItemResponse(ASSET_OTHER, "기타", other));
        }
        return out;
    }

    private List<AssetUploadedDateRangeBucketResponse> buildUploadedDateBuckets(
            boolean superAdmin, String assetGroupCode) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate toExclusive = today.plusDays(1);
        LocalDate from7 = today.minusDays(6);
        LocalDate from30 = today.minusDays(29);
        LocalDate from90 = today.minusDays(89);
        long c7 =
                dashboardMapper.countDashboardAssetsUploadedBetween(
                        superAdmin, assetGroupCode, from7, toExclusive);
        long c30 =
                dashboardMapper.countDashboardAssetsUploadedBetween(
                        superAdmin, assetGroupCode, from30, toExclusive);
        long c90 =
                dashboardMapper.countDashboardAssetsUploadedBetween(
                        superAdmin, assetGroupCode, from90, toExclusive);
        return List.of(
                new AssetUploadedDateRangeBucketResponse(
                        "LAST_7_DAYS", "최근 7일", from7.toString(), toExclusive.toString(), c7),
                new AssetUploadedDateRangeBucketResponse(
                        "LAST_30_DAYS", "최근 30일", from30.toString(), toExclusive.toString(), c30),
                new AssetUploadedDateRangeBucketResponse(
                        "LAST_90_DAYS", "최근 90일", from90.toString(), toExclusive.toString(), c90));
    }
    
    private List<AssetFacetItemResponse> buildFileExtensionTopNWithOther(boolean superAdmin, String assetGroupCode) {
        List<AssetFacetItemResponse> top =
                Objects.requireNonNullElse(
                        AssetFacetItemResponse.fromList(dashboardMapper.selectDashboardFacetFileExtensionTopN(superAdmin, assetGroupCode, 6)), List.of());
        long total = dashboardMapper.countDashboardAssets(superAdmin, assetGroupCode);
        long topSum = top.stream().mapToLong(r -> r.count() == null ? 0L : r.count()).sum();
        long other = Math.max(0, total - topSum);
        List<AssetFacetItemResponse> out = new ArrayList<>(top);
        if (other > 0) {
            out.add(new AssetFacetItemResponse(ASSET_OTHER, "기타", other));
        }
        return out.stream()
                .map(r -> {
                    if (ASSET_NO_EXTENSION.equals(r.value())) {
                        return new AssetFacetItemResponse(r.value(), "확장자 없음", r.count());
                    }
                    return r;
                })
                .toList();
    }

    private DashboardContentOverviewResponse contentOverview() {
        long totalContents = dashboardMapper.countDashboardContentAll();
        long pendingApprovals = dashboardMapper.countDashboardContentPendingApprovals();
        Map<String, Long> service = new LinkedHashMap<>();
        service.put("UNPUBLISHED", dashboardMapper.countDashboardContentByServiceStatus("UNPUBLISHED"));
        service.put("PUBLISHED", dashboardMapper.countDashboardContentByServiceStatus("PUBLISHED"));
        service.put("ARCHIVED", dashboardMapper.countDashboardContentByServiceStatus("ARCHIVED"));
        Map<String, Long> workflow = new LinkedHashMap<>();
        workflow.put(STATUS_DRAFT, dashboardMapper.countDashboardContentByWorkflowStatus(STATUS_DRAFT));
        workflow.put(
                "EDITING_IN_PROGRESS",
                dashboardMapper.countDashboardContentByWorkflowStatus("EDITING_IN_PROGRESS"));
        workflow.put("APPLIED", dashboardMapper.countDashboardContentByWorkflowStatus("APPLIED"));
        return new DashboardContentOverviewResponse(totalContents, pendingApprovals, service, workflow);
    }

    private DashboardUserBreakdownResponse usersBreakdown() {
        long totalUsers = dashboardMapper.countDashboardUsersAll();
        List<DashboardLabelCountResponse> byStatus = new ArrayList<>();
        for (String status : DASHBOARD_ACCOUNT_STATUSES) {
            long n = dashboardMapper.countDashboardUsersByAccountStatus(status);
            byStatus.add(new DashboardLabelCountResponse(status, ACCOUNT_STATUS_LABELS.getOrDefault(status, status), n));
        }
        List<DashboardLabelCountResponse> byRole = new ArrayList<>();
        for (String roleId : DASHBOARD_ROLE_IDS) {
            long n = dashboardMapper.countDashboardUsersByRoleId(roleId);
            byRole.add(new DashboardLabelCountResponse(roleId, ROLE_ID_LABELS.getOrDefault(roleId, roleId), n));
        }
        return new DashboardUserBreakdownResponse(totalUsers, byStatus, byRole);
    }
    
    private DashboardContentTemplateOverviewResponse contentTemplateOverview() {
        long total = dashboardMapper.countDashboardContentTemplatesAll();
        long active = dashboardMapper.countDashboardContentTemplatesByStatus(STATUS_ACTIVE);
        long draft = dashboardMapper.countDashboardContentTemplatesByStatus(STATUS_DRAFT);
        long templatedContents = dashboardMapper.countDashboardContentsWithTemplate();
        return new DashboardContentTemplateOverviewResponse(total, active, draft, templatedContents);
    }
    
    private DashboardContentTaxonomyOverviewResponse contentTaxonomyOverview() {
        long totalGroups = dashboardMapper.countDashboardTaxonomyGroupsAll();
        long enabledGroups = dashboardMapper.countDashboardTaxonomyGroupsEnabled();
        long totalNodes = dashboardMapper.countDashboardTaxonomyNodesAll();
        long mappedContents = dashboardMapper.countDashboardContentsMappedToTaxonomy();
        return new DashboardContentTaxonomyOverviewResponse(totalGroups, enabledGroups, totalNodes, mappedContents);
    }

    private DeployQueueSummaryResponse deployQueueSummary() {
        List<DeployStatusCountRow> rows =
                Objects.requireNonNullElse(dashboardMapper.selectDashboardDeployQueueStatusCounts(), List.of());
        Map<String, Long> countByStatus = new LinkedHashMap<>();
        long total = 0L;
        for (DeployStatusCountRow row : rows) {
            if (row.status() != null && !row.status().isBlank()) {
                countByStatus.put(row.status(), row.cnt());
                total += row.cnt();
            }
        }
        return new DeployQueueSummaryResponse(total, countByStatus);
    }

    private long myDeployRequestsTotal(UserPrincipal principal) {
        return dashboardMapper.countDashboardMyDeployRequests(requireUserId(principal));
    }

    private long inboxUnreadCount(UserPrincipal principal) {
        return dashboardMapper.countDashboardInboxUnread(requireUserId(principal));
    }

    private List<DashboardDailyCountResponse> contentCreatedDaily(LocalDate from, LocalDate to) {
        validateRange(from, to);
        LocalDate cappedTo = capToInclusive(to);
        if (from.isAfter(cappedTo)) {
            return List.of();
        }
        List<DashboardDailyCountResponse> rows = DashboardDailyCountResponse.fromList(dashboardMapper.selectContentCreatedDailyCounts(from, cappedTo));
        return fillMissingDaysWithZero(from, cappedTo, rows);
    }

    private List<DashboardDailyCountResponse> assetsRegisteredDaily(
            UserPrincipal principal, LocalDate from, LocalDate to) {
        validateRange(from, to);
        LocalDate cappedTo = capToInclusive(to);
        if (from.isAfter(cappedTo)) {
            return List.of();
        }
        AssetScope scope = resolveAssetScope(principal);
        List<DashboardDailyCountResponse> rows =
                DashboardDailyCountResponse.fromList(dashboardMapper.selectAssetRegisteredDailyCounts(scope.superAdmin(), scope.assetGroupCode(), from, cappedTo));
        return fillMissingDaysWithZero(from, cappedTo, rows);
    }

    private List<DashboardDailyCountResponse> contentViewsDaily(LocalDate from, LocalDate to) {
        validateRange(from, to);
        LocalDate cappedTo = capToInclusive(to);
        if (from.isAfter(cappedTo)) {
            return List.of();
        }
        List<DashboardDailyCountResponse> rows = DashboardDailyCountResponse.fromList(dashboardMapper.selectContentViewedDailyCounts(from, cappedTo));
        return fillMissingDaysWithZero(from, cappedTo, rows);
    }

    private static LocalDate capToInclusive(LocalDate to) {
        LocalDate today = LocalDate.now(STAT_ZONE);
        return to.isAfter(today) ? today : to;
    }

    private void validateRange(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "from, to 가 필요합니다.");
        }
        if (to.isBefore(from)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "to는 from 이상이어야 합니다.");
        }
        LocalDate cappedTo = capToInclusive(to);
        if (from.isAfter(cappedTo)) {
            return;
        }
        long spanDays = ChronoUnit.DAYS.between(from, cappedTo) + 1L;
        if (spanDays > MAX_RANGE_DAYS) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "조회 기간은 최대 " + MAX_RANGE_DAYS + "일까지 가능합니다.");
        }
    }

    private String requireUserId(UserPrincipal principal) {
        if (principal == null || principal.userId() == null || principal.userId().isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        return principal.userId();
    }

    private AssetScope resolveAssetScope(UserPrincipal principal) {
        String userId = requireUserId(principal);
        boolean superAdmin = ROLE_SUPER_ADMIN.equals(principal.role());
        if (superAdmin) {
            return new AssetScope(true, null);
        }
        String assetGroupCode = dashboardMapper.selectDashboardAssetGroupCodeForUser(userId);
        if (assetGroupCode == null || assetGroupCode.isBlank()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "사용자 그룹 정보를 확인할 수 없습니다.");
        }
        return new AssetScope(false, assetGroupCode);
    }

    private static List<DashboardDailyCountResponse> fillMissingDaysWithZero(
            LocalDate from, LocalDate toInclusive, List<DashboardDailyCountResponse> rows) {
        Map<LocalDate, Long> byDate = new LinkedHashMap<>();
        for (DashboardDailyCountResponse r : rows) {
            if (r.statDate() != null) {
                byDate.put(r.statDate(), r.count() == null ? 0L : r.count());
            }
        }
        List<DashboardDailyCountResponse> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(toInclusive); d = d.plusDays(1)) {
            out.add(new DashboardDailyCountResponse(d, byDate.getOrDefault(d, 0L)));
        }
        return out;
    }
}
