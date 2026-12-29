package com.sunset.cms.worker.schedule;

import com.sunset.cms.worker.config.WorkerQuartzInfrastructureConfiguration;
import com.sunset.cms.worker.processing.banner.BannerAbWinnerProcessor;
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
 * 배너 A/B 승자 자동 적용 스케줄. 기본 활성, 1분 주기.
 * {@code cms.banner.ab-auto-winner.enabled=false}이면 데몬 자체가 등록되지 않는다.
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.banner.ab-auto-winner", name = "enabled", havingValue = "true",
        matchIfMissing = true)
public class BannerAbWinnerDaemon {

    @Value("${cms.worker.daemon.banner-ab-winner.cron:30 0/1 * * * ?}")
    private String bannerAbWinnerCron;

    @Bean
    public JobDetail bannerAbWinnerJobDetail() {
        return org.quartz.JobBuilder.newJob(BannerAbWinnerQuartzJob.class)
                .withIdentity("bannerAbWinner", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger bannerAbWinnerTrigger(JobDetail bannerAbWinnerJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(bannerAbWinnerJobDetail)
                .withIdentity("bannerAbWinnerTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(bannerAbWinnerCron))
                .startNow()
                .build();
    }

    @Bean
    public BannerAbWinnerQuartzJob bannerAbWinnerQuartzJob(BannerAbWinnerProcessor bannerAbWinnerProcessor) {
        return new BannerAbWinnerQuartzJob(bannerAbWinnerProcessor);
    }

    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class BannerAbWinnerQuartzJob extends QuartzJobBean {

        private final BannerAbWinnerProcessor bannerAbWinnerProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                bannerAbWinnerProcessor.runCycle();
            } catch (RuntimeException e) {
                log.error("[BANNER-AB] runCycle failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}
