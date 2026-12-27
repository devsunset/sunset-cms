package com.sunset.cms.worker.schedule;

import com.sunset.cms.system.config.WorkerQuartzInfrastructureConfiguration;
import com.sunset.cms.worker.processing.geocitation.GeoCitationProcessor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.quartz.DisallowConcurrentExecution;
import org.quartz.JobDetail;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.quartz.Trigger;
import org.quartz.TriggerBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.quartz.QuartzJobBean;

/**
 * GEO 인용 추적 Quartz 잡. 기본 주기는 매일 06:00(서버 시간대)이며
 * {@code CMS_GEO_CITATION_CRON} 환경 변수로 바꿀 수 있다.
 * 제공자 미설정 시 기록 없이 로그만 남기는 골격이다(수동 모드 정상 동작).
 */
@Configuration
public class GeoCitationDaemon {

    @Value("${cms.worker.daemon.geo-citation.cron:${CMS_GEO_CITATION_CRON:0 0 6 * * ?}}")
    private String geoCitationCron;

    @Bean
    public JobDetail geoCitationJobDetail() {
        return org.quartz.JobBuilder.newJob(GeoCitationQuartzJob.class)
                .withIdentity("geoCitation", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger geoCitationTrigger(JobDetail geoCitationJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(geoCitationJobDetail)
                .withIdentity("geoCitationTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(geoCitationCron))
                .startNow()
                .build();
    }

    @Bean
    public GeoCitationQuartzJob geoCitationQuartzJob(GeoCitationProcessor geoCitationProcessor) {
        return new GeoCitationQuartzJob(geoCitationProcessor);
    }

    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class GeoCitationQuartzJob extends QuartzJobBean {

        private final GeoCitationProcessor geoCitationProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                geoCitationProcessor.processActiveQueries();
            } catch (RuntimeException e) {
                log.error("[GEO-CITATION] processActiveQueries failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}
