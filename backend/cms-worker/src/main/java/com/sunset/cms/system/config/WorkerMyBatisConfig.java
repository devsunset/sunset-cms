package com.sunset.cms.system.config;

import com.sunset.cms.system.mybatis.JsonbTypeHandler;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import javax.sql.DataSource;

/**
 * cms-worker 전용 MyBatis 설정. 매퍼 인터페이스는 {@code com.sunset.cms.worker} 하위만 스캔한다.
 *
 * <p>XML 위치는 {@code classpath*:mapper} 이하를 스캔한다(예: {@code **&#47;*.xml} glob과 동일한 범위).
 * PostgreSQL {@code jsonb} 는 {@link JsonbTypeHandler} 로 매핑한다.</p>
 */
@Configuration
@MapperScan(
        basePackages = "com.sunset.cms.worker",
        annotationClass = Mapper.class
)
/**
 * WorkerMyBatisConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class WorkerMyBatisConfig {

    /**
     * {@link SqlSessionFactory} 빈. 카멜케이스 매핑 및 {@link JsonbTypeHandler} 등록 포함.
     *
     * @param dataSource JDBC 데이터소스
     * @return MyBatis SqlSessionFactory
     * @throws Exception 팩토리 생성 실패 시
     */
    @Bean
    public SqlSessionFactory sqlSessionFactory(DataSource dataSource) throws Exception {
        SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
        factory.setDataSource(dataSource);
        factory.setMapperLocations(
                new PathMatchingResourcePatternResolver().getResources("classpath*:mapper/**/*.xml")
        );
        factory.setTypeHandlersPackage("com.sunset.cms.system.mybatis");

        org.apache.ibatis.session.Configuration configuration = new org.apache.ibatis.session.Configuration();
        configuration.setMapUnderscoreToCamelCase(true);
        configuration.getTypeHandlerRegistry().register(JsonbTypeHandler.class);
        factory.setConfiguration(configuration);

        return factory.getObject();
    }
}
