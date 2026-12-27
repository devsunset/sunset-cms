package com.sunset.cms.infra.config;

import jakarta.annotation.PreDestroy;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.TaskDecorator;
import org.springframework.core.task.support.TaskExecutorAdapter;
import org.springframework.scheduling.annotation.AsyncConfigurer;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.aop.interceptor.AsyncUncaughtExceptionHandler;

/**
 * {@link org.springframework.scheduling.annotation.Async @Async} 메서드가 <b>별도 스레드</b>에서 돌 때도
 * 로그의 {@code traceId}(MDC)가 끊기지 않도록 {@link TaskDecorator}를 붙인 실행기를 제공합니다.
 * <p><b>왜 필요한가:</b> HTTP 요청 스레드에서 MDC에 넣은 traceId는 기본적으로 자식 스레드로 복사되지 않습니다.
 * 비동기 작업 로그가 요청과 연결되지 않으면 장애 추적이 어렵습니다.</p>
 * <p><b>Java 21 Virtual Thread:</b> {@link java.util.concurrent.Executors#newVirtualThreadPerTaskExecutor()}로
 * 경량 스레드를 사용합니다(블로킹 I/O가 많은 작업에 유리).</p>
 * <p><b>종료:</b> JVM 종료 시 {@link #shutdownAsyncExecutor()}로 실행기를 닫습니다.</p>
 */
@Configuration
@EnableAsync
@Slf4j
/**
 * AsyncConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class AsyncConfig implements AsyncConfigurer {

    private final ExecutorService virtualExecutor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor();

    @Override
    public Executor getAsyncExecutor() {
        TaskExecutorAdapter adapter = new TaskExecutorAdapter(virtualExecutor);
        adapter.setTaskDecorator(mdcTaskDecorator());
        return adapter;
    }

    @Override
    public AsyncUncaughtExceptionHandler getAsyncUncaughtExceptionHandler() {
        return (throwable, method, params) ->
                log.error("Unhandled async exception at method={}", method.getName(), throwable);
    }

    private TaskDecorator mdcTaskDecorator() {
        return runnable -> {
            Map<String, String> contextMap = MDC.getCopyOfContextMap();
            return () -> {
                Map<String, String> previous = MDC.getCopyOfContextMap();
                try {
                    if (contextMap != null) {
                        MDC.setContextMap(contextMap);
                    } else {
                        MDC.clear();
                    }
                    runnable.run();
                } finally {
                    if (previous != null) {
                        MDC.setContextMap(previous);
                    } else {
                        MDC.clear();
                    }
                }
            };
        };
    }

    @PreDestroy
    public void shutdownAsyncExecutor() {
        virtualExecutor.shutdown();
    }
}
