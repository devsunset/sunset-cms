package com.sunset.cms.infra.config;

import com.sunset.cms.infra.mybatis.AuditInterceptor;
import com.sunset.cms.common.mybatis.JsonbTypeHandler;
import com.sunset.cms.infra.mybatis.SqlBoundLoggingInterceptor;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import javax.sql.DataSource;

/**
 * MyBatis 핵심 설정(매퍼 스캔 + {@link SqlSessionFactory}).
 * <p><b>왜 이 클래스가 필요한가</b></p>
 * <ul>
 *   <li>Spring Boot만 쓰면 자동설정으로도 동작하지만, 이 프로젝트는 <b>감사 인터셉터</b>와
 *       <b>바인딩 SQL 로그</b>, <b>JSONB TypeHandler</b>를 한곳에서 고정하고 싶어서 명시적으로 빈을 정의합니다.</li>
 *   <li>Author/Publish가 <b>같은 SqlSessionFactory 정책</b>을 공유하므로 매퍼 XML 경로·플러그인이 어긋나지 않습니다.</li>
 * </ul>
 * <p><b>{@code @MapperScan} 주의:</b> 예전에는 {@code com.sunset.cms} 전체를 스캔해
 * {@code ObjectStorage} 같은 <b>일반 인터페이스까지 MyBatis 매퍼로 등록</b>되어 런타임 오류가 났습니다.
 * 지금은 {@code annotationClass = Mapper.class}로 <b>{@link Mapper}가 붙은 인터페이스만</b> 매퍼로 등록합니다.</p>
 */
@Configuration
// 패키지 내 모든 인터페이스가 아니라 @Mapper가 붙은 매퍼만 등록(ObjectStorage 등 일반 인터페이스 제외)
/**
 * MyBatisConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
@MapperScan(
        basePackages = "com.sunset.cms",
        annotationClass = Mapper.class
)
public class MyBatisConfig {

    /**
     * 애플리케이션 전역에서 사용하는 단일 {@link SqlSessionFactory}.
     * <p><b>매퍼 XML 위치:</b> {@code PathMatchingResourcePatternResolver}에 전달하는 glob과 동일하게,
     * 클래스패스상 {@code mapper} 폴더 이하의 모든 XML을 읽습니다(author, infra, publish JAR에 흩어진 매퍼 포함).</p>
     * <p><b>플러그인 순서:</b> 먼저 {@link AuditInterceptor}, 다음 {@link SqlBoundLoggingInterceptor}.
     * 순서를 바꾸면 로그에 찍히는 SQL/시간 정보 의미가 달라질 수 있으므로 운영 검증 후 변경하세요.</p>
     */
    @Bean
    public SqlSessionFactory sqlSessionFactory(DataSource dataSource) throws Exception {
        SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
        // 단일 DataSource 기준으로 author/publish 공통 매퍼를 동일 전략으로 초기화한다.
        factory.setDataSource(dataSource);
        factory.setMapperLocations(
                new PathMatchingResourcePatternResolver().getResources("classpath*:mapper/**/*.xml")
        );
        // setTypeHandlersPackage: 해당 패키지 아래 TypeHandler를 스캔 등록(Jsonb, TEXT[] 등)
        factory.setTypeHandlersPackage("com.sunset.cms.infra.mybatis,com.sunset.cms.common.mybatis");
        // AuditInterceptor: CUD 시점 추적(디버그 로그), SqlBoundLoggingInterceptor: 바인딩 치환된 SQL을 SQL_BIND 로거로 출력
        factory.setPlugins(new AuditInterceptor(), new SqlBoundLoggingInterceptor());

        org.apache.ibatis.session.Configuration configuration = new org.apache.ibatis.session.Configuration();
        // snake_case 컬럼 → camelCase 프로퍼티 자동 매핑 (DB 컨벤션과 Java 빈 이름을 맞추기 위함)
        configuration.setMapUnderscoreToCamelCase(true);
        // XML에서 resultType으로 Map을 쓰는 JSONB 컬럼 등에 대비해 핸들러를 명시 등록
        configuration.getTypeHandlerRegistry().register(JsonbTypeHandler.class);
        factory.setConfiguration(configuration);

        return factory.getObject();
    }
}
