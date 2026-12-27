package com.sunset.cms.worker.schedule;

import com.sunset.cms.system.config.WorkerQuartzInfrastructureConfiguration;
import com.sunset.cms.worker.processing.seoartifact.SeoArtifactProcessor;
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
 * SeoArtifactDaemon 클래스.
 *
 * 배치/워커 실행 흐름에서 작업 단계를 수행하는 처리 구성 요소이다.
 * 주기 실행, 상태 전이, 후속 작업 트리거를 운영 정책에 맞춰 조정한다.
 */

@Configuration
public class SeoArtifactDaemon {

    @Value("${cms.worker.daemon.seo-artifact.cron:0 0/5 * * * ?}")
    private String seoArtifactCron;

    @Bean
    public JobDetail seoArtifactJobDetail() {
        return org.quartz.JobBuilder.newJob(SeoArtifactQuartzJob.class)
                .withIdentity("seoArtifact", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger seoArtifactTrigger(JobDetail seoArtifactJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(seoArtifactJobDetail)
                .withIdentity("seoArtifactTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(seoArtifactCron))
                .startNow()
                .build();
    }

    @Bean
    public SeoArtifactQuartzJob seoArtifactQuartzJob(SeoArtifactProcessor seoArtifactProcessor) {
        return new SeoArtifactQuartzJob(seoArtifactProcessor);
    }

    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class SeoArtifactQuartzJob extends QuartzJobBean {

        private final SeoArtifactProcessor seoArtifactProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                seoArtifactProcessor.processPendingRefreshEvents();
                seoArtifactProcessor.rebuildAllArtifacts();
            } catch (RuntimeException e) {
                log.error("[SEO-ARTIFACT] rebuildAllArtifacts failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}

