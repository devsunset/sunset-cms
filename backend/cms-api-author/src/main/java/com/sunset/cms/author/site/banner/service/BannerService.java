package com.sunset.cms.author.site.banner.service;

import com.sunset.cms.author.site.banner.dto.response.BannerResponse;
import com.sunset.cms.author.site.banner.dto.response.BannerStatsResponse;

import com.sunset.cms.author.site.banner.dto.request.BannerUpsertRequest;
import com.sunset.cms.author.site.banner.dto.request.BannerListRequest;
import com.sunset.cms.author.site.banner.dto.response.BannerInternalResponse;
import com.sunset.cms.author.site.banner.dto.response.BannerStatsInternalResponse;
import com.sunset.cms.author.site.banner.mapper.BannerMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BannerService {
    private final BannerMapper bannerMapper;

    /** A/B 승자 자동 적용 여부(worker와 같은 설정). 상태 표시용. */
    @Value("${cms.banner.ab-auto-winner.enabled:true}")
    private boolean abAutoWinnerEnabled = true;

    /** A/B 승자 판정 최소 노출 수(변형별, worker와 같은 설정). 상태 표시용. */
    @Value("${cms.banner.ab-auto-winner.min-impressions:1000}")
    private long abMinImpressions = 1000L;

    @Transactional(readOnly = true)
    public List<BannerResponse> list(BannerListRequest filter) {
        BannerListRequest normalized = new BannerListRequest(
                CommonUtil.blankToNull(filter.title()),
                filter.placementCode() == null || filter.placementCode().isBlank() ? null : filter.placementCode().trim().toUpperCase(Locale.ROOT),
                CommonUtil.blankToNull(filter.imageUrl()),
                CommonUtil.blankToNull(filter.bodyHtml()),
                CommonUtil.blankToNull(filter.linkUrl()),
                CommonUtil.blankToNull(filter.targetWindow()),
                filter.sortOrder(),
                filter.active(),
                CommonUtil.blankToNull(filter.sortBy()),
                CommonUtil.blankToNull(filter.sortDir()));
        List<BannerInternalResponse> rows = bannerMapper.selectBanners(normalized);
        return BannerResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public BannerResponse get(long id) {
        BannerInternalResponse row = bannerMapper.selectBanner(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return BannerResponse.from(row);
    }

    @Transactional(readOnly = true)
    public List<BannerStatsResponse> stats() {
        List<BannerStatsInternalResponse> rows = bannerMapper.selectBannerStats();
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        long threshold = abMinImpressions < 1 ? 1000L : abMinImpressions;
        Map<String, List<BannerStatsInternalResponse>> groups = new LinkedHashMap<>();
        for (BannerStatsInternalResponse row : rows) {
            if (row.abGroup() != null && Boolean.TRUE.equals(row.active())) {
                groups.computeIfAbsent(abSegmentKey(row),
                        key -> new java.util.ArrayList<>()).add(row);
            }
        }
        return rows.stream()
                .map(row -> BannerStatsResponse.from(row,
                        abStatus(row, groups.get(abSegmentKey(row)),
                                abAutoWinnerEnabled, threshold),
                        abAutoWinnerEnabled, threshold))
                .toList();
    }

    /** A/B 세그먼트 키: placement+그룹+언어+타게팅(worker 판정과 동일 기준). */
    static String abSegmentKey(BannerStatsInternalResponse row) {
        return row.placementCode() + "\n" + row.abGroup() + "\n"
                + (row.localeLang() == null ? "" : row.localeLang()) + "\n"
                + (row.targetingText() == null ? "" : row.targetingText());
    }

    /**
     * 배너 한 건의 A/B 자동 승자 상태를 판정한다(worker 판정 규칙과 동일 기준).
     * group은 같은 placement+그룹의 활성 변형 목록이다.
     */
    static String abStatus(BannerStatsInternalResponse row, List<BannerStatsInternalResponse> group,
                           boolean autoWinnerEnabled, long minImpressions) {
        if (row.abGroup() == null) {
            return "NOT_AB";
        }
        int weight = row.abWeight() == null ? 50 : row.abWeight();
        if (row.abWinnerAt() != null) {
            if (weight == 100) {
                return "AUTO_WINNER";
            }
            return weight == 0 ? "AUTO_ELIMINATED" : "MANUAL_ADJUSTED";
        }
        if (!Boolean.TRUE.equals(row.active()) || group == null || group.size() < 2) {
            return "INACTIVE";
        }
        long hundreds = group.stream().filter(r -> (r.abWeight() == null ? 50 : r.abWeight()) == 100).count();
        long zeros = group.stream().filter(r -> (r.abWeight() == null ? 50 : r.abWeight()) == 0).count();
        if (hundreds == 1 && zeros == group.size() - 1) {
            return weight == 100 ? "MANUAL_FIXED" : "MANUAL_ELIMINATED";
        }
        if (!autoWinnerEnabled) {
            return "DISABLED";
        }
        boolean allReached = group.stream()
                .allMatch(r -> (r.impressions() == null ? 0L : r.impressions()) >= minImpressions);
        if (!allReached) {
            return "RUNNING";
        }
        // 최소 노출을 모두 채웠는데 아직 고정되지 않았다면 CTR 동률이거나 다음 주기 대기 중이다.
        long bestClicks = -1;
        long bestImpressions = 1;
        boolean tied = false;
        for (BannerStatsInternalResponse r : group) {
            long impressions = r.impressions() == null ? 0L : r.impressions();
            long clicks = r.clicks() == null ? 0L : r.clicks();
            if (bestClicks < 0 || clicks * bestImpressions > bestClicks * impressions) {
                bestClicks = clicks;
                bestImpressions = impressions;
                tied = false;
            } else if (clicks * bestImpressions == bestClicks * impressions) {
                tied = true;
            }
        }
        return tied ? "TIE" : "RUNNING";
    }

    @Transactional
    public boolean create(BannerUpsertRequest body, Authentication authentication) {
        BannerUpsertRequest normalized = normalize(body);
        boolean created = bannerMapper.insertBanner(normalized, requireUserId(authentication)) > 0;
        if (created) {
            // 승자가 정해진 그룹에 새 변형이 들어오면 실험을 초기화한다.
            // 그러지 않으면 새 변형이 기존 가중치로 승자를 우회해 노출되고 재판정도 없다.
            resetAbSegmentIfWinnerApplied(normalized);
        }
        return created;
    }

    @Transactional
    public boolean update(long id, BannerUpsertRequest body, Authentication authentication) {
        BannerInternalResponse before = bannerMapper.selectBanner(id);
        BannerUpsertRequest normalized = normalize(body);
        if (bannerMapper.updateBanner(id, normalized, requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        // 그룹·언어·타게팅·내용·활성 상태가 바뀌면 과거 성과로 정한 승자는 더 이상
        // 유효하지 않다. 가중치·순서·노출 기간만 바꾼 수동 조정은 승자를 유지한다.
        if (before != null && isMaterialAbChange(before, normalized)) {
            resetAbSegmentIfWinnerApplied(normalized);
            if (before.abGroup() != null
                    && (!java.util.Objects.equals(before.placementCode(), normalized.placementCode())
                            || !java.util.Objects.equals(before.abGroup(), normalized.abGroup()))) {
                bannerMapper.resetAbWinnerSegment(before.placementCode(), before.abGroup(),
                        localeLang(before.locale()), before.targeting());
                bannerMapper.deleteAbSegmentEvents(before.placementCode(), before.abGroup(),
                        localeLang(before.locale()), before.targeting());
            }
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        BannerInternalResponse before = bannerMapper.selectBanner(id);
        if (bannerMapper.deleteBanner(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (before != null && before.abGroup() != null) {
            bannerMapper.resetAbWinnerSegment(before.placementCode(), before.abGroup(),
                    localeLang(before.locale()), before.targeting());
            bannerMapper.deleteAbSegmentEvents(before.placementCode(), before.abGroup(),
                    localeLang(before.locale()), before.targeting());
        }
        return true;
    }

    private void resetAbSegmentIfWinnerApplied(BannerUpsertRequest normalized) {
        if (normalized.abGroup() == null) {
            return;
        }
        int reset = bannerMapper.resetAbWinnerSegment(normalized.placementCode(),
                normalized.abGroup(), localeLang(normalized.locale()), normalized.targeting());
        if (reset > 0) {
            bannerMapper.deleteAbSegmentEvents(normalized.placementCode(),
                    normalized.abGroup(), localeLang(normalized.locale()), normalized.targeting());
        }
    }

    private static boolean isMaterialAbChange(BannerInternalResponse before, BannerUpsertRequest next) {
        if (before.abGroup() == null && next.abGroup() == null) {
            return false;
        }
        return !java.util.Objects.equals(before.placementCode(), next.placementCode())
                || !java.util.Objects.equals(before.abGroup(), next.abGroup())
                || !java.util.Objects.equals(before.abVariant(), next.abVariant())
                || !java.util.Objects.equals(localeLang(before.locale()), localeLang(next.locale()))
                || !java.util.Objects.equals(before.targeting(), next.targeting())
                || !java.util.Objects.equals(before.active(), next.active() == null ? Boolean.TRUE : next.active())
                || !java.util.Objects.equals(before.title(), next.title())
                || !java.util.Objects.equals(before.imageUrl(), next.imageUrl())
                || !java.util.Objects.equals(before.bodyHtml(), next.bodyHtml())
                || !java.util.Objects.equals(before.linkUrl(), next.linkUrl());
    }

    static String localeLang(String locale) {
        if (locale == null || locale.isBlank()) {
            return null;
        }
        return locale.trim().toLowerCase(Locale.ROOT).split("-")[0];
    }

    private static final Set<String> TARGET_VISITORS = Set.of("NEW", "RETURNING");
    private static final Set<String> TARGET_DEVICES = Set.of("MOBILE", "TABLET", "DESKTOP");

    /** 공개 화면에 실제 슬롯이 있는 배치 코드만 허용한다(오타 배너의 조용한 미노출 방지). */
    private static final Set<String> PLACEMENTS =
            Set.of("TOP_BAR", "HOME_HERO", "HOME_TOP", "COMMON_TOP", "COMMON_BOTTOM");

    static String normalizePlacementCode(String raw) {
        String code = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!PLACEMENTS.contains(code)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "노출 슬롯 코드는 TOP_BAR, HOME_HERO, HOME_TOP, COMMON_TOP, COMMON_BOTTOM 중 하나여야 합니다.");
        }
        return code;
    }

    /**
     * 언어·개인화·A/B 필드를 저장 전에 정규화한다.
     * 타게팅은 허용 키만 남기고, A/B는 그룹·변형이 함께 있을 때만 유지한다
     * (DB chk_banner_ab_pair와 같은 규칙을 서비스에서 먼저 보장).
     */
    static BannerUpsertRequest normalize(BannerUpsertRequest body) {
        if (body.exposeFrom() != null && body.exposeTo() != null
                && body.exposeFrom().isAfter(body.exposeTo())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "노출 시작 시각이 종료 시각보다 늦습니다.");
        }
        String locale = normalizeLocale(body.locale());
        String abGroup = CommonUtil.blankToNull(body.abGroup());
        String abVariant = CommonUtil.blankToNull(body.abVariant());
        if ((abGroup == null) != (abVariant == null)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "A/B 그룹과 변형은 함께 지정하거나 함께 비워야 합니다.");
        }
        Integer abWeight = body.abWeight() == null ? 50 : Math.max(0, Math.min(100, body.abWeight()));
        return new BannerUpsertRequest(
                body.title(), normalizePlacementCode(body.placementCode()), body.imageUrl(), body.bodyHtml(), body.linkUrl(),
                body.targetWindow(), body.sortOrder(), body.exposeFrom(), body.exposeTo(), body.active(),
                locale, normalizeTargeting(body.targeting()), abGroup, abVariant, abWeight);
    }

    /**
     * locale을 DB 체크(^[a-z]{2}(-[A-Z]{2})?$)에 맞는 형태로 정규화한다.
     * 'EN'→'en', 'ko-kr'→'ko-KR'. 형식이 틀리면 조용히 버리지 않고 거부한다.
     */
    static String normalizeLocale(String raw) {
        String locale = CommonUtil.blankToNull(raw);
        if (locale == null) {
            return null;
        }
        String[] parts = locale.trim().split("-");
        if (parts.length > 2 || !parts[0].matches("(?i)[a-z]{2}")
                || (parts.length == 2 && !parts[1].matches("(?i)[a-z]{2}"))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "locale 형식이 올바르지 않습니다: " + raw);
        }
        String lang = parts[0].toLowerCase(Locale.ROOT);
        return parts.length == 2 ? lang + "-" + parts[1].toUpperCase(Locale.ROOT) : lang;
    }

    /**
     * 허용 키(visitor/device/hourFrom/hourTo/weekdays)만 남긴 타게팅 맵. 비면 null.
     * 허용되지 않은 값은 조용히 버리지 않는다. 조건이 전부 버려지면 타게팅 배너가
     * 전체 노출로 바뀌는 사고가 되므로 입력 오류로 거부한다.
     */
    static Map<String, Object> normalizeTargeting(Map<String, Object> targeting) {
        if (targeting == null || targeting.isEmpty()) {
            return null;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        Object visitor = targeting.get("visitor");
        if (visitor != null) {
            if (visitor instanceof String v && TARGET_VISITORS.contains(v)) {
                out.put("visitor", v);
            } else {
                throw invalidTargeting("visitor", visitor);
            }
        }
        Object device = targeting.get("device");
        if (device != null) {
            if (device instanceof String d && TARGET_DEVICES.contains(d)) {
                out.put("device", d);
            } else {
                throw invalidTargeting("device", device);
            }
        }
        putHour(out, targeting, "hourFrom");
        putHour(out, targeting, "hourTo");
        Object weekdays = targeting.get("weekdays");
        if (weekdays != null) {
            if (!(weekdays instanceof List<?> list)) {
                throw invalidTargeting("weekdays", weekdays);
            }
            List<Integer> days = new java.util.ArrayList<>();
            for (Object item : list) {
                int day = requireInt(item, "weekdays");
                if (day < 0 || day > 6) {
                    throw invalidTargeting("weekdays", item);
                }
                if (!days.contains(day)) {
                    days.add(day);
                }
            }
            days.sort(Integer::compareTo);
            if (!days.isEmpty() && days.size() < 7) {
                out.put("weekdays", days);
            }
        }
        return out.isEmpty() ? null : out;
    }

    private static BusinessException invalidTargeting(String key, Object value) {
        return new BusinessException(ErrorCode.INVALID_INPUT,
                "개인화 타게팅 값이 올바르지 않습니다: " + key + "=" + value);
    }

    private static int requireInt(Object value, String key) {
        if (value instanceof Number n && n.doubleValue() == Math.rint(n.doubleValue())) {
            return n.intValue();
        }
        throw invalidTargeting(key, value);
    }

    private static void putHour(Map<String, Object> out, Map<String, Object> targeting, String key) {
        Object value = targeting.get(key);
        if (value == null) {
            return;
        }
        int hour = requireInt(value, key);
        if (hour < 0 || hour > 23) {
            throw invalidTargeting(key, value);
        }
        out.put(key, hour);
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
