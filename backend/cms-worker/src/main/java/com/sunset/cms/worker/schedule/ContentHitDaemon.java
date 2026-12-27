package com.sunset.cms.worker.schedule;

import com.sunset.cms.system.config.WorkerQuartzInfrastructureConfiguration;
import com.sunset.cms.worker.processing.contenthit.ContentHitProcessor;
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
 * ContentHitDaemon 클래스.
 *
 * 배치/워커 실행 흐름에서 작업 단계를 수행하는 처리 구성 요소이다.
 * 주기 실행, 상태 전이, 후속 작업 트리거를 운영 정책에 맞춰 조정한다.
 */
@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "true", matchIfMissing = true)
public class ContentHitDaemon {

    @Value("${cms.worker.daemon.content-hit-flush.cron:0/5 * * * * ?}")
    private String contentHitCron;

    @Bean
    public JobDetail contentHitJobDetail() {
        return org.quartz.JobBuilder.newJob(ContentHitQuartzJob.class)
                .withIdentity("contentHitFlush", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger contentHitTrigger(JobDetail contentHitJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(contentHitJobDetail)
                .withIdentity("contentHitFlushTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(contentHitCron))
                .startNow()
                .build();
    }

    /**
     * Quartz 가 사용할 Job 인스턴스. {@link JobDetail} 의 jobClass({@link ContentHitQuartzJob})와
     * 타입이 일치해야 Spring 의 Quartz 연동이 동일 빈을 사용한다.
     */
    @Bean
    public ContentHitQuartzJob contentHitQuartzJob(ContentHitProcessor contentHitProcessor) {
        return new ContentHitQuartzJob(contentHitProcessor);
    }

    /**
     * Quartz 가 주기적으로 호출하는 히트 플러시 사이클.
     *
     * <p><b>반드시 {@code static}</b>: Quartz 는 바깥 {@link ContentHitDaemon} 인스턴스 없이 Job 을 생성하므로
     * 비정적 이너 클래스는 사용할 수 없다.</p>
     */
    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class ContentHitQuartzJob extends QuartzJobBean {

        private final ContentHitProcessor contentHitProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                contentHitProcessor.runFlushCycle();
            } catch (RuntimeException e) {
                log.error("[CONTENT-HIT-FLUSH] runFlushCycle failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}
