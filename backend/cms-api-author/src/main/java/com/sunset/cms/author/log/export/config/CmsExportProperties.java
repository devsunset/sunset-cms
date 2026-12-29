package com.sunset.cms.author.log.export.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import lombok.Getter;
import lombok.Setter;

@ConfigurationProperties(prefix = "cms.export")
@Getter
@Setter
public class CmsExportProperties {

    /** 이 건수 이상이면 CSV (동일 건수 포함). */
    private int rowThreshold = 5000;

    /** 전체 다운로드 시 허용 최대 행 수. */
    private int maxRows = 100000;

    

    

    

    
}
