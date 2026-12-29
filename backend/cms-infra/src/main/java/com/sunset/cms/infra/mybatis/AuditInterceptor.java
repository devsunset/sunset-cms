package com.sunset.cms.infra.mybatis;

import org.apache.ibatis.executor.Executor;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.mapping.SqlCommandType;
import org.apache.ibatis.plugin.Interceptor;
import org.apache.ibatis.plugin.Intercepts;
import org.apache.ibatis.plugin.Invocation;
import org.apache.ibatis.plugin.Signature;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;

/**
 * MyBatis {@link Executor#update} 한정(즉 <b>CUD</b>)으로 동작하는 경량 인터셉터입니다.
 * <p><b>목적:</b> 요청 {@code traceId}(MDC)와 매퍼 statement ID, 소요 시간을 DEBUG 로그로 남겨
 * “어떤 요청이 어떤 DB 변경을 했는지” 대략적인 추적선을 제공합니다.</p>
 * <p><b>주의:</b> 이 로그만으로 규정 감사를 대체하기엔 부족할 수 있습니다. 확정적인 감사는
 * {@link com.sunset.cms.infra.audit.AuditAspect} + {@code cms_audit_log} 테이블을 참고하세요.</p>
 * <p><b>SELECT는 제외:</b> {@code update}만 후킹합니다(이름이 헷갈리지만 MyBatis에서 INSERT도 update 경로로 갑니다).</p>
 */
/**
 * AuditInterceptor 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
@Intercepts({
        @Signature(type = Executor.class, method = "update", args = {MappedStatement.class, Object.class})
})
@Slf4j
public class AuditInterceptor implements Interceptor {

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        Object[] args = invocation.getArgs();
        if (args == null || args.length < 1 || args[0] == null) {
            return invocation.proceed();
        }
        MappedStatement ms = (MappedStatement) args[0];
        SqlCommandType commandType = ms.getSqlCommandType();
        String traceId = MDC.get("traceId");

        log.debug("[AUDIT] traceId={}, operation={}, statement={}",
                traceId, commandType, ms.getId());

        long start = System.currentTimeMillis();
        Object result = invocation.proceed();
        long elapsed = System.currentTimeMillis() - start;

        log.debug("[AUDIT] traceId={}, statement={}, elapsed={}ms",
                traceId, ms.getId(), elapsed);

        return result;
    }
}
