package com.sunset.cms.infra.embed.service.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * 임베드 허용 도메인 규칙(author 등록 검증과 publish 제공 검사가 같은 규칙을 쓴다).
 * 호스트명, {@code *.도메인} 와일드카드, 전체 허용 {@code *}를 지원한다.
 */
@Component
public class EmbedDomainSupport {

    private static final Pattern HOST_PATTERN = Pattern.compile(
            "^(\\*\\.)?([a-z0-9]([a-z0-9-]*[a-z0-9])?)(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$");
    private static final Pattern LOCAL_HOST_PATTERN = Pattern.compile(
            "^localhost(:[0-9]{1,5})?$");

    /** 입력 도메인 목록을 검증하고 CSV로 정규화한다. 스킴·경로·포트는 떼어낸다. */
    public String normalizeDomains(List<String> rawDomains) {
        List<String> normalized = new ArrayList<>();
        if (rawDomains != null) {
            for (String raw : rawDomains) {
                if (raw == null || raw.isBlank()) {
                    continue;
                }
                String domain = normalizeOne(raw.trim());
                if (!normalized.contains(domain)) {
                    normalized.add(domain);
                }
            }
        }
        if (normalized.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "허용 도메인을 1개 이상 입력하세요. 모든 사이트 허용은 * 입니다.");
        }
        return String.join(",", normalized);
    }

    public List<String> parseDomains(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        List<String> domains = new ArrayList<>();
        for (String part : csv.split(",")) {
            String domain = part.trim().toLowerCase(Locale.ROOT);
            if (!domain.isEmpty()) {
                domains.add(domain);
            }
        }
        return domains;
    }

    /**
     * 요청 Origin/Referer 호스트가 허용 목록에 있는지 검사한다.
     * 둘 다 없으면(서버 간 호출 등) 전체 허용(*)일 때만 통과시킨다.
     */
    public boolean isAllowed(String allowedDomainsCsv, String origin, String referer) {
        List<String> allowed = parseDomains(allowedDomainsCsv);
        if (allowed.contains("*")) {
            return true;
        }
        String host = hostOf(origin);
        if (host == null) {
            host = hostOf(referer);
        }
        if (host == null) {
            return false;
        }
        for (String domain : allowed) {
            if (domain.startsWith("*.")) {
                String suffix = domain.substring(1);
                if (host.endsWith(suffix) && !host.equals(domain.substring(2))) {
                    return true;
                }
            } else if (host.equals(domain) || host.equals(stripPort(domain))) {
                return true;
            }
        }
        return false;
    }

    /** 허용된 Origin이면 CORS 응답에 그대로 돌려줄 값을, 아니면 null을 반환한다. */
    public String allowedOrigin(String allowedDomainsCsv, String origin, String referer) {
        if (origin == null || origin.isBlank()) {
            return null;
        }
        return isAllowed(allowedDomainsCsv, origin, referer) ? origin.trim() : null;
    }

    private String normalizeOne(String raw) {
        String value = raw.toLowerCase(Locale.ROOT);
        if ("*".equals(value)) {
            return value;
        }
        value = value.replaceFirst("^https?://", "");
        int slash = value.indexOf('/');
        if (slash >= 0) {
            value = value.substring(0, slash);
        }
        if (LOCAL_HOST_PATTERN.matcher(value).matches()) {
            return value;
        }
        String hostOnly = stripPort(value);
        if (!HOST_PATTERN.matcher(hostOnly).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "허용 도메인 형식이 올바르지 않습니다: " + raw
                            + " (예: www.partner.co.kr, *.partner.co.kr, *)");
        }
        return hostOnly;
    }

    private static String stripPort(String host) {
        int colon = host.lastIndexOf(':');
        if (colon > 0 && host.substring(colon + 1).matches("[0-9]{1,5}")) {
            return host.substring(0, colon);
        }
        return host;
    }

    private static String hostOf(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        try {
            String host = URI.create(url.trim()).getHost();
            return host == null ? null : host.toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
