package com.sunset.cms.infra.audit;

import org.springframework.boot.context.properties.ConfigurationProperties;
import lombok.Getter;
import lombok.Setter;

/**
 * 감사 로그에 HTTP 요청/응답 본문을 얼마나 담을지 제어하는 설정입니다.
 * <p>바인딩: {@code cms.audit.snapshot.*} (Author {@code application.yml}).</p>
 * <p><b>개인정보·용량:</b> 스냅샷을 켜면 DB 용량과 유출 면적이 커지므로 운영에서는 필요한 최소한만 켜고
 * 문자 수 상한 필드로 잘라 냅니다.</p>
 */
@ConfigurationProperties(prefix = "cms.audit.snapshot")
@Getter
@Setter
/**
 * AuditSnapshotProperties 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditSnapshotProperties {

    /** {@code true}이면 요청 스냅샷(쿼리·폼·JSON body 등, multipart 파일 제외)을 감사 레코드에 포함 */
    private boolean requestEnabled = false;
    /** true 이면 응답 본문 직렬화 스냅샷 저장(바이너리/스트리밍 제외) */
    private boolean responseEnabled = false;
    /** 요청 스냅샷 JSON 문자열 최대 길이(초과 시 절단) */
    private int maxRequestChars = 8000;
    /** 응답 스냅샷 JSON 문자열 최대 길이(초과 시 절단) */
    private int maxResponseChars = 8000;

    

    

    

    

    

    

    

    
}
