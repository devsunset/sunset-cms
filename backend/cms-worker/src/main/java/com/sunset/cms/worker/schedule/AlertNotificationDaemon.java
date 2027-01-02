package com.sunset.cms.worker.schedule;

import com.sunset.cms.worker.config.WorkerQuartzInfrastructureConfiguration;
import com.sunset.cms.worker.processing.alert.AlertNotificationProcessor;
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
 * 만료·승인 SLA 알림 스케줄. 기본 활성, 10분 주기.
 * {@code cms.alert.enabled=false}이면 데몬 자체가 등록되지 않는다.
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.alert", name = "enabled", havingValue = "true",
        matchIfMissing = true)
public class AlertNotificationDaemon {

    @Value("${cms.worker.daemon.alert-notification.cron:0 0/10 * * * ?}")
    private String alertNotificationCron;

    @Bean
    public JobDetail alertNotificationJobDetail() {
        return org.quartz.JobBuilder.newJob(AlertNotificationQuartzJob.class)
                .withIdentity("alertNotification", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger alertNotificationTrigger(JobDetail alertNotificationJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(alertNotificationJobDetail)
                .withIdentity("alertNotificationTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(alertNotificationCron))
                .startNow()
                .build();
    }

    @Bean
    public AlertNotificationQuartzJob alertNotificationQuartzJob(
            AlertNotificationProcessor alertNotificationProcessor) {
        return new AlertNotificationQuartzJob(alertNotificationProcessor);
    }

    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class AlertNotificationQuartzJob extends QuartzJobBean {

        private final AlertNotificationProcessor alertNotificationProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                alertNotificationProcessor.runCycle();
            } catch (RuntimeException e) {
                log.error("[ALERT] runCycle failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}
