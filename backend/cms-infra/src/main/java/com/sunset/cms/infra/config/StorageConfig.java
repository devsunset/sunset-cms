package com.sunset.cms.infra.config;

import org.springframework.beans.factory.annotation.Value;
import com.sunset.cms.infra.storage.StorageTypeCloudCondition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Conditional;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.net.URI;

/**
 * AWS S3 호환 API(MinIO 포함)에 연결하는 <b>저수준 클라이언트</b> 빈을 등록합니다.
 * <p><b>언제 로드되나:</b> {@code storage.type=cloud} 일 때만. {@code server}(기본) 등이면 스킵되고
 * {@link com.sunset.cms.infra.storage.impl.LocalObjectStorage} 등이 활성화됩니다.</p>
 * <p><b>endpointOverride + forcePathStyle:</b> 로컬 MinIO처럼 가상 호스트 스타일이 아닌
 * {@code http://host:9000/bucket/key} 형태(path-style)를 쓰기 위한 전형적인 조합입니다.</p>
 * <p><b>민감 정보:</b> access-key/secret-key는 환경 변수(STORAGE_CLOUD_ACCESS_KEY/STORAGE_CLOUD_SECRET_KEY)로 주입합니다. 코드와 설정 파일에 평문으로 넣지 마세요.</p>
 */
@Configuration
@Conditional(StorageTypeCloudCondition.class)
/**
 * StorageConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class StorageConfig {

    @Value("${storage.cloud.endpoint:${storage.endpoint}}")
    private String endpoint;

    /**
     * 브라우저가 직접 접속하는 presigned URL 전용 엔드포인트.
     * 내부 엔드포인트(예: 컨테이너 네트워크의 {@code http://minio:9000})와 다를 때만 설정하며,
     * 비어 있으면 {@link #endpoint}를 그대로 쓴다.
     */
    @Value("${storage.cloud.public-endpoint:}")
    private String publicEndpoint;

    @Value("${storage.cloud.access-key:${storage.access-key}}")
    private String accessKey;

    @Value("${storage.cloud.secret-key:${storage.secret-key}}")
    private String secretKey;

    @Value("${storage.cloud.region:${storage.region:us-east-1}}")
    private String region;

    /**
     * 동기 API로 오브젝트 PUT/GET/DELETE, 리스트 등을 수행합니다. Presigned URL 발급은 {@link software.amazon.awssdk.services.s3.presigner.S3Presigner}가 담당합니다.
     */
    @Bean
    public S3Client s3Client() {
        return S3Client.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey, secretKey)))
                .forcePathStyle(true)
                .build();
    }

    /**
     * 브라우저/클라이언트가 직접 S3에 PUT/GET 하도록 <b>서명된 URL</b>을 만들 때 사용합니다.
     */
    @Bean
    public S3Presigner s3Presigner() {
        String presignerEndpoint = publicEndpoint == null || publicEndpoint.isBlank() ? endpoint : publicEndpoint;
        return S3Presigner.builder()
                .endpointOverride(URI.create(presignerEndpoint))
                .region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey, secretKey)))
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())
                .build();
    }
}
