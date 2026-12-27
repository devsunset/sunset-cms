package com.sunset.cms.worker.schedule;

import com.sunset.cms.worker.processing.contentdeploy.ContentDeployProcessor;
import com.sunset.cms.system.config.WorkerQuartzInfrastructureConfiguration;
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
 * ContentDeployDaemon 클래스.
 *
 * 배치/워커 실행 흐름에서 작업 단계를 수행하는 처리 구성 요소이다.
 * 주기 실행, 상태 전이, 후속 작업 트리거를 운영 정책에 맞춰 조정한다.
 */
@Configuration
public class ContentDeployDaemon {

    @Value("${cms.worker.daemon.content-deploy.cron:0/5 * * * * ?}")
    private String contentDeployCron;

    @Bean
    public JobDetail contentDeployEventJobDetail() {
        return org.quartz.JobBuilder.newJob(ContentDeployQuartzJob.class)
                .withIdentity("contentDeployEvent", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger contentDeployEventTrigger(JobDetail contentDeployEventJobDetail) {
        return TriggerBuilder.newTrigger()
                .forJob(contentDeployEventJobDetail)
                .withIdentity("contentDeployEventTrigger", WorkerQuartzInfrastructureConfiguration.QUARTZ_JOB_GROUP)
                .withSchedule(WorkerQuartzInfrastructureConfiguration.cronScheduleDoNothingOnMisfire(contentDeployCron))
                .startNow()
                .build();
    }

    /**
     * Quartz 가 사용할 Job 인스턴스. {@link JobDetail} 의 jobClass({@link ContentDeployQuartzJob})와
     * 타입이 일치해야 Spring 의 Quartz 연동이 동일 빈을 사용한다.
     */
    @Bean
    public ContentDeployQuartzJob contentDeployQuartzJob(ContentDeployProcessor contentDeployProcessor) {
        return new ContentDeployQuartzJob(contentDeployProcessor);
    }

    /**
     * Quartz 가 주기적으로 호출하는 콘텐츠 발행 후처리 사이클.
     *
     * <p><b>반드시 {@code static}</b>: Quartz 는 바깥 {@link ContentDeployDaemon} 인스턴스 없이 Job 을 생성하므로
     * 비정적 이너 클래스는 사용할 수 없다.</p>
     */
    @DisallowConcurrentExecution
    @RequiredArgsConstructor
    @Slf4j
    public static class ContentDeployQuartzJob extends QuartzJobBean {

        private final ContentDeployProcessor contentDeployProcessor;

        @Override
        protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
            try {
                contentDeployProcessor.runDeployPollingCycle();
            } catch (RuntimeException e) {
                log.error("[CONTENT-DEPLOY] runDeployPollingCycle failed", e);
                throw new JobExecutionException(e);
            }
        }
    }
}
