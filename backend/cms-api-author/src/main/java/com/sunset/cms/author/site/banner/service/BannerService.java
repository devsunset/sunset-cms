package com.sunset.cms.author.site.banner.service;

import com.sunset.cms.author.site.banner.dto.response.BannerResponse;
import com.sunset.cms.author.site.banner.dto.response.BannerStatsResponse;

import com.sunset.cms.author.site.banner.dto.request.BannerUpsertRequest;
import com.sunset.cms.author.site.banner.dto.request.BannerListRequest;
import com.sunset.cms.author.site.banner.dto.row.BannerRow;
import com.sunset.cms.author.site.banner.dto.row.BannerStatsRow;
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
/**
 * BannerService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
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
                CommonUtil.blankToNull(filter.placementCode()),
                CommonUtil.blankToNull(filter.imageUrl()),
                CommonUtil.blankToNull(filter.bodyHtml()),
                CommonUtil.blankToNull(filter.linkUrl()),
                CommonUtil.blankToNull(filter.targetWindow()),
                filter.sortOrder(),
                filter.active(),
                CommonUtil.blankToNull(filter.sortBy()),
                CommonUtil.blankToNull(filter.sortDir()));
        List<BannerRow> rows = bannerMapper.selectBanners(normalized);
        return BannerResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public BannerResponse get(long id) {
        BannerRow row = bannerMapper.selectBanner(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return BannerResponse.from(row);
    }

    @Transactional(readOnly = true)
    public List<BannerStatsResponse> stats() {
        List<BannerStatsRow> rows = bannerMapper.selectBannerStats();
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        long threshold = abMinImpressions < 1 ? 1000L : abMinImpressions;
        Map<String, List<BannerStatsRow>> groups = new LinkedHashMap<>();
        for (BannerStatsRow row : rows) {
            if (row.abGroup() != null && Boolean.TRUE.equals(row.active())) {
                groups.computeIfAbsent(row.placementCode() + "\n" + row.abGroup(),
                        key -> new java.util.ArrayList<>()).add(row);
            }
        }
        return rows.stream()
                .map(row -> BannerStatsResponse.from(row,
                        abStatus(row, groups.get(row.placementCode() + "\n" + row.abGroup()),
                                abAutoWinnerEnabled, threshold),
                        abAutoWinnerEnabled, threshold))
                .toList();
    }

    /**
     * 배너 한 건의 A/B 자동 승자 상태를 판정한다(worker 판정 규칙과 동일 기준).
     * group은 같은 placement+그룹의 활성 변형 목록이다.
     */
    static String abStatus(BannerStatsRow row, List<BannerStatsRow> group,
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
        for (BannerStatsRow r : group) {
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
        return bannerMapper.insertBanner(normalize(body), requireUserId(authentication)) > 0;
    }

    @Transactional
    public boolean update(long id, BannerUpsertRequest body, Authentication authentication) {
        if (bannerMapper.updateBanner(id, normalize(body), requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        if (bannerMapper.deleteBanner(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    private static final Set<String> TARGET_VISITORS = Set.of("NEW", "RETURNING");
    private static final Set<String> TARGET_DEVICES = Set.of("MOBILE", "TABLET", "DESKTOP");

    /**
     * 언어·개인화·A/B 필드를 저장 전에 정규화한다.
     * 타게팅은 허용 키만 남기고, A/B는 그룹·변형이 함께 있을 때만 유지한다
     * (DB chk_banner_ab_pair와 같은 규칙을 서비스에서 먼저 보장).
     */
    static BannerUpsertRequest normalize(BannerUpsertRequest body) {
        String locale = CommonUtil.blankToNull(body.locale());
        if (locale != null) {
            locale = locale.toLowerCase(Locale.ROOT);
        }
        String abGroup = CommonUtil.blankToNull(body.abGroup());
        String abVariant = CommonUtil.blankToNull(body.abVariant());
        if (abGroup == null || abVariant == null) {
            abGroup = null;
            abVariant = null;
        }
        Integer abWeight = body.abWeight() == null ? 50 : Math.max(0, Math.min(100, body.abWeight()));
        return new BannerUpsertRequest(
                body.title(), body.placementCode(), body.imageUrl(), body.bodyHtml(), body.linkUrl(),
                body.targetWindow(), body.sortOrder(), body.exposeFrom(), body.exposeTo(), body.active(),
                locale, normalizeTargeting(body.targeting()), abGroup, abVariant, abWeight);
    }

    /** 허용 키(visitor/device/hourFrom/hourTo/weekdays)만 남긴 타게팅 맵. 비면 null. */
    static Map<String, Object> normalizeTargeting(Map<String, Object> targeting) {
        if (targeting == null || targeting.isEmpty()) {
            return null;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        Object visitor = targeting.get("visitor");
        if (visitor instanceof String v && TARGET_VISITORS.contains(v)) {
            out.put("visitor", v);
        }
        Object device = targeting.get("device");
        if (device instanceof String d && TARGET_DEVICES.contains(d)) {
            out.put("device", d);
        }
        putHour(out, targeting, "hourFrom");
        putHour(out, targeting, "hourTo");
        Object weekdays = targeting.get("weekdays");
        if (weekdays instanceof List<?> list) {
            List<Integer> days = list.stream()
                    .filter(Number.class::isInstance)
                    .map(n -> ((Number) n).intValue())
                    .filter(d -> d >= 0 && d <= 6)
                    .distinct()
                    .sorted()
                    .toList();
            if (!days.isEmpty() && days.size() < 7) {
                out.put("weekdays", days);
            }
        }
        return out.isEmpty() ? null : out;
    }

    private static void putHour(Map<String, Object> out, Map<String, Object> targeting, String key) {
        Object value = targeting.get(key);
        if (value instanceof Number n) {
            int hour = n.intValue();
            if (hour >= 0 && hour <= 23) {
                out.put(key, hour);
            }
        }
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
