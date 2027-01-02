package com.sunset.cms.infra.siteconfig;

import java.util.Arrays;
import java.util.Optional;

/**
 * 사이트 설정 토글로 켜고 끌 수 있는 공개 기능.
 *
 * <p>여기 있는 기능만 토글 대상이다. 끄면 공개 API와 화면 진입점이 실제로
 * 막혀야 하며, 저장만 되고 반영되지 않는 항목은 추가하지 않는다.
 * 댓글·공개 회원가입은 이 제품에 없는 기능이라 토글로 만들지 않는다.</p>
 */
public enum SiteFeature {
    SEARCH("검색", "공개 사이트 검색 화면과 검색 API"),
    BANNER("배너", "공개 화면 배너 노출과 노출·클릭 기록"),
    POPUP("팝업", "공개 화면 팝업 노출"),
    SITEMAP("사이트맵", "공개 사이트맵 페이지와 sitemap.xml"),
    EXTERNAL_API("외부 연동 API", "X-API-Key 기반 외부 콘텐츠 조회 API"),
    CONSENT_BANNER("동의 배너", "쿠키·개인정보 동의 배너 표시(철회는 항상 가능)");

    private final String label;
    private final String description;

    SiteFeature(String label, String description) {
        this.label = label;
        this.description = description;
    }

    public String label() {
        return label;
    }

    public String description() {
        return description;
    }

    public static Optional<SiteFeature> fromCode(String code) {
        if (code == null) {
            return Optional.empty();
        }
        return Arrays.stream(values()).filter(feature -> feature.name().equals(code.trim())).findFirst();
    }
}
