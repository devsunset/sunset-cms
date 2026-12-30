package com.sunset.cms.worker.schedule;

import com.sunset.cms.worker.config.WorkerQuartzInfrastructureConfiguration;
import com.sunset.cms.worker.processing.hit.rollup.ContentHitRollupProcessor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.quartz.DisallowConcurrentExecution;
import org.quartz.JobDetail;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.quartz.Trigger;
import org.quartz.TriggerBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.quartz.QuartzJobBean;

/**
 * 콘텐츠 조회수 hour/referrer 요약 롤업 스케줄.
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.worker.daemon.content-hit-rollup", name = "enabled", havingValue = "true",
        matchIfMissing = true)
public class ContentHitRollupDaemon {

    @Value("${cms.worker.daemon.content-hit-rollup.cron:15 0/1 * * * ?}")
    private String contentHitRollupCron;

    @Bean
    public JobDetail contentHitRollupJobDetail() {
        return org.quartz.JobBuilder.newJob(ContentHitRollupQuartzJob.class)
                .withIdentity("contentHitRollup", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger contentHitRollupTrigger(JobDetail contentHitRollupJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(contentHitRollupJobDetail)
                .withIdentity("contentHitRollupTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(contentHitRollupCron))
                .startNow()
                .build();
    }

    @Bean
    public ContentHitRollupQuartzJob contentHitRollupQuartzJob(ContentHitRollupProcessor contentHitRollupProcessor) {
        return new ContentHitRollupQuartzJob(contentHitRollupProcessor);
    }

    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class ContentHitRollupQuartzJob extends QuartzJobBean {

        private final ContentHitRollupProcessor contentHitRollupProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                contentHitRollupProcessor.runRollupCycle();
            } catch (RuntimeException e) {
                log.error("[CONTENT-HIT-ROLLUP] runRollupCycle failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}
