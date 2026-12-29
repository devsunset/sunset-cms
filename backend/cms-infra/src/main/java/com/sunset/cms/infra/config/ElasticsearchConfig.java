package com.sunset.cms.infra.config;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.json.jackson.JacksonJsonpMapper;
import co.elastic.clients.transport.rest5_client.Rest5ClientTransport;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.apache.hc.core5.http.HttpHost;
import org.apache.hc.client5.http.auth.AuthScope;
import org.apache.hc.client5.http.auth.UsernamePasswordCredentials;
import org.apache.hc.client5.http.impl.auth.BasicCredentialsProvider;
import co.elastic.clients.transport.rest5_client.low_level.Rest5Client;
import co.elastic.clients.transport.rest5_client.low_level.Rest5ClientBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Elasticsearch REST 클라이언트({@link Rest5Client})와 고수준 API({@link ElasticsearchClient}) 빈을 등록합니다.
 * <p><b>인증:</b> password가 비어 있으면 Basic 인증을 붙이지 않습니다(로컬 개발). 운영에서는 반드시 계정/비밀번호를 설정하세요.</p>
 * <p>애플리케이션 코드는 주로 {@link ElasticsearchClient}만 주입받아 검색/색인을 수행합니다.</p>
 */
@Configuration
/**
 * ElasticsearchConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class ElasticsearchConfig {

    @Value("${elasticsearch.host:localhost}")
    private String host;

    @Value("${elasticsearch.port:9200}")
    private int port;

    @Value("${elasticsearch.scheme:http}")
    private String scheme;

    @Value("${elasticsearch.username:elastic}")
    private String username;

    @Value("${elasticsearch.password:}")
    private String password;

    @Bean
    public Rest5Client restClient() {
        Rest5ClientBuilder builder = Rest5Client.builder(new HttpHost(scheme, host, port));
        if (password != null && !password.isBlank()) {
            BasicCredentialsProvider credentialsProvider = new BasicCredentialsProvider();
            credentialsProvider.setCredentials(
                    new AuthScope(null, -1),
                    new UsernamePasswordCredentials(username != null && !username.isBlank() ? username : "elastic", password.toCharArray())
            );
            builder.setHttpClientConfigCallback(httpClientBuilder ->
                    httpClientBuilder.setDefaultCredentialsProvider(credentialsProvider));
        }
        return builder.build();
    }

    /**
     * 공식 Java API 클라이언트. 인덱스 생성, 문서 색인, 검색 DSL 실행 등에 사용합니다.
     */
    @Bean
    public ElasticsearchClient elasticsearchClient(Rest5Client restClient) {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        Rest5ClientTransport transport = new Rest5ClientTransport(restClient, new JacksonJsonpMapper(mapper));
        return new ElasticsearchClient(transport);
    }
}
