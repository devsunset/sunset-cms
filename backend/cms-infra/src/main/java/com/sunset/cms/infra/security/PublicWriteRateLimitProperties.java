package com.sunset.cms.infra.security;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 공개(비로그인) 쓰기 엔드포인트 rate limit 설정.
 *
 * <p>바인딩: {@code cms.security.rate-limit.*}. 한도는 클라이언트 IP 기준 고정 윈도우이며,
 * 한도를 0 이하로 두면 해당 버킷만 비활성화된다. 공유 NAT(사무실·학교) 뒤 다수 사용자가
 * 한 IP로 보이는 환경에서는 한도를 올려야 한다.</p>
 */
@ConfigurationProperties(prefix = "cms.security.rate-limit")
@Getter
@Setter
public class PublicWriteRateLimitProperties {

    /** 전체 스위치. {@code false}이면 어떤 버킷도 제한하지 않는다(개발·부하 테스트용). */
    private boolean enabled = true;

    /**
     * {@code true}이면 {@code X-Forwarded-For} 첫 값을 클라이언트 IP로 쓴다.
     * 신뢰할 수 있는 리버스 프록시가 헤더를 덮어쓰는 환경에서만 켠다.
     * 직접 노출된 서버에서 켜면 헤더 위조로 제한을 우회할 수 있어 기본값은 {@code false}다.
     */
    private boolean trustForwardedFor = false;

    /** 공개 계정 신청(POST /api/public/account-requests): IP당 10분에 5건. */
    private int accountRequestLimit = 5;
    private int accountRequestWindowSeconds = 600;

    /** 로그인·로그인 사전 점검(POST /api/auth/login[/probe] 합산): IP당 5분에 30건. 계정별 잠금과 별개로 자격 증명 대입을 늦춘다. */
    private int loginLimit = 30;
    private int loginWindowSeconds = 300;

    /** 콘텐츠 조회수 기록(POST /api/content/contents/hits): IP당 1분에 120건. */
    private int contentHitLimit = 120;
    private int contentHitWindowSeconds = 60;

    /** 배너 노출·클릭 기록(POST /api/site/banners/{id}/events): IP당 1분에 120건. */
    private int bannerEventLimit = 120;
    private int bannerEventWindowSeconds = 60;

    /** 동의 기록(POST /api/site/consent): IP당 1분에 30건. 동의·거부·철회 반복 남용을 막는다. */
    private int consentRecordLimit = 30;
    private int consentRecordWindowSeconds = 60;

    /** 서명 URL 업로드(PUT 스토리지 콘텐츠 경로): IP당 10분에 60건. 서명 토큰이 있어도 대역폭 남용을 막는다. */
    private int storageUploadLimit = 60;
    private int storageUploadWindowSeconds = 600;
}
