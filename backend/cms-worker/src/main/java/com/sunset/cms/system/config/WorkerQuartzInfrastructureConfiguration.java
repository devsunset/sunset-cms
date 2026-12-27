package com.sunset.cms.system.config;

import org.quartz.CronScheduleBuilder;

/**
 * WorkerQuartzInfrastructureConfiguration 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public final class WorkerQuartzInfrastructureConfiguration {

    private WorkerQuartzInfrastructureConfiguration() {
        // 유틸 클래스 — 인스턴스화 금지
    }

    /** Quartz 에 등록되는 Job·Trigger 그룹 이름(클러스터 내 식별용). */
    public static final String QUARTZ_JOB_GROUP = "CMS_WORKER";

    /**
     * Quartz Cron 표현식을 스케줄 빌더로 변환한다. JVM 기본 시간대를 사용한다.
     *
     * @param cronExpression Quartz 6·7 필드 cron (예: {@code 0/5 * * * * ?})
     * @return {@link CronScheduleBuilder#cronSchedule(String)} 결과
     * @throws IllegalStateException {@code cronExpression} 이 null 이거나 공백일 때
     */
    public static CronScheduleBuilder cronSchedule(String cronExpression) {
        if (cronExpression == null || cronExpression.isBlank()) {
            throw new IllegalStateException("cms.worker.daemon.*.cron must not be blank");
        }
        return CronScheduleBuilder.cronSchedule(cronExpression.trim());
    }

    /**
     * 발행 데몬 등 “한 번에 하나만” 돌리고, 실행 지연으로 놓친 트리거를 끝난 뒤 연속 보충 실행하지 않을 때 사용.
     * <p>미실행(misfire) 시 {@link CronScheduleBuilder#withMisfireHandlingInstructionDoNothing()} —
     * 밀린 실행은 건너뛰고 다음 Cron 시각까지 기다린다({@link org.quartz.Trigger#MISFIRE_INSTRUCTION_DO_NOTHING}).</p>
     */
    public static CronScheduleBuilder cronScheduleDoNothingOnMisfire(String cronExpression) {
        return cronSchedule(cronExpression).withMisfireHandlingInstructionDoNothing();
    }
}
