package com.sunset.cms.infra.config;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

/**
 * presigned URL은 브라우저가 직접 접속하므로, 내부 엔드포인트와 공개 엔드포인트가
 * 다르면 공개 엔드포인트로 서명해야 한다(DEF-16 회귀 방지).
 */
class StorageConfigTest {

    private StorageConfiguration config(String endpoint, String publicEndpoint) {
        StorageConfiguration config = new StorageConfiguration();
        ReflectionTestUtils.setField(config, "endpoint", endpoint);
        ReflectionTestUtils.setField(config, "publicEndpoint", publicEndpoint);
        ReflectionTestUtils.setField(config, "accessKey", "test-access-key");
        ReflectionTestUtils.setField(config, "secretKey", "test-secret-key");
        ReflectionTestUtils.setField(config, "region", "us-east-1");
        return config;
    }

    private String presignedPutUrl(StorageConfiguration config) {
        try (S3Presigner presigner = config.s3Presigner()) {
            return presigner
                    .presignPutObject(
                            PutObjectPresignRequest.builder()
                                    .signatureDuration(Duration.ofMinutes(5))
                                    .putObjectRequest(
                                            request -> request.bucket("cms-files").key("a/b.png"))
                                    .build())
                    .url()
                    .toString();
        }
    }

    @Test
    void presignerUsesPublicEndpointWhenConfigured() {
        String url = presignedPutUrl(config("http://minio:9000", "http://localhost:9000"));
        assertTrue(url.startsWith("http://localhost:9000/cms-files/a/b.png"), url);
    }

    @Test
    void presignerFallsBackToInternalEndpointWhenPublicEndpointBlank() {
        String url = presignedPutUrl(config("http://localhost:9000", ""));
        assertTrue(url.startsWith("http://localhost:9000/cms-files/a/b.png"), url);
    }
}
