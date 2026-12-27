package com.sunset.cms.author.logs.export.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import lombok.Getter;
import lombok.Setter;

/**
 * CmsExportProperties 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
@ConfigurationProperties(prefix = "cms.export")
@Getter
@Setter
public class CmsExportProperties {

    /** 이 건수 이상이면 CSV (동일 건수 포함). */
    private int rowThreshold = 5000;

    /** 전체 다운로드 시 허용 최대 행 수. */
    private int maxRows = 100000;

    

    

    

    
}
