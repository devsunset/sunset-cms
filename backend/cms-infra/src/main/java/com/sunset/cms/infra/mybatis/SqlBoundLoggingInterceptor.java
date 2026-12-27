package com.sunset.cms.infra.mybatis;

import org.apache.ibatis.executor.Executor;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.mapping.ParameterMapping;
import org.apache.ibatis.mapping.ParameterMode;
import org.apache.ibatis.plugin.Interceptor;
import org.apache.ibatis.plugin.Intercepts;
import org.apache.ibatis.plugin.Invocation;
import org.apache.ibatis.plugin.Plugin;
import org.apache.ibatis.plugin.Signature;
import org.apache.ibatis.reflection.MetaObject;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.ResultHandler;
import org.apache.ibatis.session.RowBounds;
import org.apache.ibatis.type.TypeHandlerRegistry;
import lombok.extern.slf4j.Slf4j;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.Date;
import java.util.List;
import java.util.Properties;

/**
 * MyBatis가 실행하기 직전의 SQL에 <b>바인딩 파라미터 값을 치환</b>해 문자열로 로그에 남깁니다.
 * <p><b>로거 이름:</b> {@code SQL_BIND} — 운영에서 레벨(INFO)과 출력 대상을 logback으로 조정합니다.</p>
 * <p><b>주의:</b> 로그에 개인정보가 섞일 수 있으므로 prod 정책에 맞게 마스킹/레벨을 조정하세요.</p>
 * <p><b>실행 범위:</b> {@link Executor#update} 및 {@link Executor#query}를 가로채므로 SELECT/INSERT/UPDATE/DELETE 모두 포함됩니다.</p>
 */
@Intercepts({
        @Signature(type = Executor.class, method = "update", args = {MappedStatement.class, Object.class}),
        @Signature(type = Executor.class, method = "query",
                args = {MappedStatement.class, Object.class, RowBounds.class, ResultHandler.class}),
        @Signature(type = Executor.class, method = "query",
                args = {MappedStatement.class, Object.class, RowBounds.class, ResultHandler.class, org.apache.ibatis.cache.CacheKey.class, BoundSql.class})
})
@Slf4j(topic = "SQL_BIND")
/**
 * SqlBoundLoggingInterceptor 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class SqlBoundLoggingInterceptor implements Interceptor {

    private static final String AUDIT_LOG_MAPPER_NS = "com.sunset.cms.infra.audit.AuditLogMapper.";
    private static final KeywordSpec[] PRETTY_KEYWORDS = new KeywordSpec[]{
            // 3-word joins
            new KeywordSpec("LEFT OUTER JOIN", 3, true, 0, 2),
            new KeywordSpec("RIGHT OUTER JOIN", 3, true, 0, 2),
            new KeywordSpec("FULL OUTER JOIN", 3, true, 0, 2),
            // 2-word joins
            new KeywordSpec("LEFT JOIN", 2, true, 0, 2),
            new KeywordSpec("RIGHT JOIN", 2, true, 0, 2),
            new KeywordSpec("INNER JOIN", 2, true, 0, 2),
            new KeywordSpec("CROSS JOIN", 2, true, 0, 2),
            // group/order
            new KeywordSpec("GROUP BY", 2, true, 2, 2),
            new KeywordSpec("ORDER BY", 2, true, 2, 2),
            // single keywords
            new KeywordSpec("SELECT", 1, true, 0, 2),
            new KeywordSpec("FROM", 1, true, 2, 2),
            new KeywordSpec("WHERE", 1, true, 2, 2),
            new KeywordSpec("HAVING", 1, true, 2, 2),
            new KeywordSpec("VALUES", 1, true, 2, 2),
            new KeywordSpec("LIMIT", 1, true, 2, 2),
            new KeywordSpec("OFFSET", 1, true, 2, 2),
            new KeywordSpec("AND", 1, true, 0, 0),
            new KeywordSpec("OR", 1, true, 0, 0),
    };

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        if (log.isInfoEnabled()) {
            MappedStatement mappedStatement = (MappedStatement) invocation.getArgs()[0];
            if (shouldSkipSqlBindLog(mappedStatement.getId())) {
                return invocation.proceed();
            }
            Object parameterObject = invocation.getArgs()[1];
            BoundSql boundSql = extractBoundSql(invocation, mappedStatement, parameterObject);
            String boundSqlText = toExecutableSql(mappedStatement.getConfiguration(), boundSql);
            String pretty = prettySqlForLog(boundSqlText);
            log.info("{}\n{}", mappedStatement.getId(), pretty);
        }
        return invocation.proceed();
    }

    @Override
    public Object plugin(Object target) {
        return Plugin.wrap(target, this);
    }

    @Override
    public void setProperties(Properties properties) {
        // no-op
    }

    private static BoundSql extractBoundSql(Invocation invocation, MappedStatement ms, Object parameterObject) {
        if (invocation.getArgs().length == 6 && invocation.getArgs()[5] instanceof BoundSql boundSql) {
            return boundSql;
        }
        return ms.getBoundSql(parameterObject);
    }

    private static String toExecutableSql(Configuration configuration, BoundSql boundSql) {
        String sql = normalizeWhitespace(boundSql.getSql());
        List<ParameterMapping> mappings = boundSql.getParameterMappings();
        if (mappings == null || mappings.isEmpty()) {
            return sql;
        }

        Object parameterObject = boundSql.getParameterObject();
        TypeHandlerRegistry typeHandlerRegistry = configuration.getTypeHandlerRegistry();
        MetaObject metaObject = parameterObject == null ? null : configuration.newMetaObject(parameterObject);

        for (ParameterMapping pm : mappings) {
            if (pm.getMode() == ParameterMode.OUT) {
                continue;
            }
            Object value = resolveValue(boundSql, parameterObject, metaObject, typeHandlerRegistry, pm.getProperty());
            sql = replaceFirstPlaceholder(sql, formatValue(value));
        }
        return sql;
    }

    private static Object resolveValue(
            BoundSql boundSql,
            Object parameterObject,
            MetaObject metaObject,
            TypeHandlerRegistry typeHandlerRegistry,
            String property
    ) {
        if (boundSql.hasAdditionalParameter(property)) {
            return boundSql.getAdditionalParameter(property);
        }
        if (parameterObject == null) {
            return null;
        }
        if (typeHandlerRegistry.hasTypeHandler(parameterObject.getClass())) {
            return parameterObject;
        }
        if (metaObject != null && metaObject.hasGetter(property)) {
            return metaObject.getValue(property);
        }
        return null;
    }

    private static String replaceFirstPlaceholder(String sql, String valueLiteral) {
        int idx = sql.indexOf('?');
        if (idx < 0) {
            return sql;
        }
        return sql.substring(0, idx) + valueLiteral + sql.substring(idx + 1);
    }

    private static String normalizeWhitespace(String sql) {
        return sql == null ? "" : sql.replaceAll("\\s+", " ").trim();
    }

    private static boolean shouldSkipSqlBindLog(String statementId) {
        if (statementId == null || statementId.isBlank()) {
            return true;
        }
        // 감사로그 INSERT/UPDATE는 sql.log에서 제외(노이즈 제거 목적)
        return statementId.startsWith(AUDIT_LOG_MAPPER_NS);
    }

    /**
     * 로그 가독성을 위해 SQL을 멀티라인으로 포맷한다.
     * - 문자열 리터럴('...') 내부는 건드리지 않는다.
     * - 바인딩이 완료된 실행 SQL 기준으로 동작한다.
     */
    private static String prettySqlForLog(String sql) {
        String normalized = normalizeWhitespace(sql);
        if (normalized.isEmpty()) {
            return normalized;
        }
        return prettySqlFromNormalized(normalized).trim();
    }

    private static String prettySqlFromNormalized(String sql) {
        StringBuilder out = new StringBuilder(sql.length() + 64);
        int indent = 0;
        boolean inQuote = false;

        int i = 0;
        while (i < sql.length()) {
            char c = sql.charAt(i);
            int nextIndex = i + 1;
            boolean handled = false;

            if (c == '\'') {
                int next = appendQuote(sql, i, out);
                boolean toggled = (next == i + 1);
                if (toggled) {
                    inQuote = !inQuote;
                }
                nextIndex = next;
                handled = true;
            } else if (!inQuote) {
                KeywordMatch match = matchKeywordAt(sql, i);
                if (match != null) {
                    indent = applyKeyword(out, match, indent);
                    nextIndex = match.nextIndex();
                    handled = true;
                } else if (c == ',') {
                    out.append(c).append('\n').append(spaces(indent));
                    handled = true;
                }
            }

            if (!handled) {
                out.append(c);
            }

            i = nextIndex;
        }
        return out.toString();
    }

    private static int appendQuote(String sql, int i, StringBuilder out) {
        if (isEscapedSingleQuote(sql, i)) {
            out.append("''");
            return i + 2;
        }
        out.append('\'');
        return i + 1;
    }

    private static boolean isEscapedSingleQuote(String sql, int i) {
        return i + 1 < sql.length() && sql.charAt(i) == '\'' && sql.charAt(i + 1) == '\'';
    }

    private static int applyKeyword(StringBuilder out, KeywordMatch match, int indent) {
        String keyword = match.keywordUpper();
        boolean isSelect = "SELECT".equals(keyword);
        boolean needsLeadingBreak = !out.isEmpty() && match.breakBefore();
        if (needsLeadingBreak) {
            int baseIndent = isSelect ? 0 : Math.max(0, indent - 2);
            out.append('\n').append(spaces(baseIndent));
            indent = baseIndent;
        } else if (match.breakBefore()) {
            out.append('\n').append(spaces(indent));
        }

        if (match.dedentBefore() > 0) {
            indent = Math.max(0, indent - match.dedentBefore());
        }

        out.append(match.keywordOriginal());

        if (match.indentAfter() > 0) {
            indent = Math.max(0, indent + match.indentAfter());
        }
        return indent;
    }

    private static KeywordMatch matchKeywordAt(String sql, int i) {
        if (!isWordStart(sql, i)) {
            return null;
        }
        for (KeywordSpec spec : PRETTY_KEYWORDS) {
            KeywordMatch match = tryMatch(sql, i, spec.keywordUpper(), spec.words(), spec.breakBefore(), spec.dedentBefore(), spec.indentAfter());
            if (match != null) {
                return match;
            }
        }
        return null;
    }

    private static KeywordMatch tryMatch(
            String sql,
            int i,
            String keywordUpper,
            int words,
            boolean breakBefore,
            int dedentBefore,
            int indentAfter
    ) {
        String original = readOriginal(sql, i, words);
        if (original.isEmpty()) {
            return null;
        }
        if (!original.equalsIgnoreCase(keywordUpper)) {
            return null;
        }
        return new KeywordMatch(
                original,
                keywordUpper,
                i + original.length(),
                breakBefore,
                dedentBefore,
                indentAfter
        );
    }

    private static boolean isWordStart(String s, int i) {
        if (i < 0 || i >= s.length()) {
            return false;
        }
        char c = s.charAt(i);
        if (!Character.isLetter(c)) {
            return false;
        }
        if (i == 0) {
            return true;
        }
        char prev = s.charAt(i - 1);
        return !Character.isLetter(prev);
    }

    private static String readOriginal(String s, int i, int wordCount) {
        int j = i;
        int words = 0;
        boolean inWord = false;
        while (j < s.length() && words < wordCount) {
            char c = s.charAt(j);
            if (Character.isLetter(c)) {
                if (!inWord) {
                    inWord = true;
                    words++;
                }
            } else if (c == ' ') {
                inWord = false;
            }
            j++;
        }
        while (j < s.length() && s.charAt(j) == ' ') {
            j++;
        }
        return s.substring(i, j).trim();
    }

    private record KeywordMatch(
            String keywordOriginal,
            String keywordUpper,
            int nextIndex,
            boolean breakBefore,
            int dedentBefore,
            int indentAfter
    ) {
    }

    private record KeywordSpec(
            String keywordUpper,
            int words,
            boolean breakBefore,
            int dedentBefore,
            int indentAfter
    ) {
    }

    private static String spaces(int n) {
        if (n <= 0) return "";
        return " ".repeat(n);
    }

    private static String formatValue(Object value) {
        if (value == null) {
            return "NULL";
        }
        if (value instanceof Number || value instanceof Boolean) {
            return String.valueOf(value);
        }
        if (value instanceof Date
                || value instanceof LocalDate
                || value instanceof LocalDateTime
                || value instanceof LocalTime
                || value instanceof OffsetDateTime
                || value instanceof ZonedDateTime) {
            return "'" + value + "'";
        }
        if (value instanceof byte[]) {
            return "'<binary>'";
        }
        String s = String.valueOf(value).replace("'", "''");
        return "'" + s + "'";
    }
}

