package com.sunset.cms.infra.storage.impl;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.storage.ObjectStorage;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import com.sunset.cms.infra.storage.StorageTypeCloudCondition;
import org.springframework.context.annotation.Conditional;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.BucketAlreadyExistsException;
import software.amazon.awssdk.services.s3.model.BucketAlreadyOwnedByYouException;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectsRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Response;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.ObjectIdentifier;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * <b>S3 호환 스토리지(MinIO 포함)</b>를 사용하는 {@link ObjectStorage} 구현입니다.
 * <p><b>의존성:</b> {@link StorageConfig}가 만든 {@link software.amazon.awssdk.services.s3.S3Client}와
 * {@link software.amazon.awssdk.services.s3.presigner.S3Presigner}를 주입받습니다.</p>
 * <p><b>Presigned URL:</b> 업로드/다운로드는 브라우저가 <b>애플리케이션 서버를 거치지 않고</b> S3에 직접 바이트를 보내기 위해
 * 유효기간이 있는 서명 URL을 발급합니다. {@code storage.cloud.presigned-url-expiry}로 초 단위 TTL을 조정합니다.</p>
 * <p><b>버킷 자동 생성:</b> {@link #ensureBucketExists()}에서 기동 시 버킷 존재를 확인하고 없으면 생성 시도합니다.
 * 운영 권한이 제한된 환경에서는 실패 로그만 남을 수 있으므로, 운영 가이드에 맞게 버킷을 미리 만들어 두는 편이 안전합니다.</p>
 * <p><b>prefix 삭제:</b> S3에는 “폴더”가 없지만 키 prefix로 묶인 객체를 {@link #deleteByPrefix}에서
 * 리스트 후 배치 삭제합니다(1000개 단위 페이지네이션).</p>
 */
@Service
@Conditional(StorageTypeCloudCondition.class)
@RequiredArgsConstructor
@Slf4j
/**
 * S3ObjectStorage 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class S3ObjectStorage implements ObjectStorage {

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;

    @Value("${storage.cloud.bucket:${storage.bucket:cms-files}}")
    private String bucketName;

    @Value("${storage.cloud.presigned-url-expiry:${storage.presigned-url-expiry:3600}}")
    private long presignedUrlExpiry;

    /**
     * 애플리케이션 기동 직후 한 번 실행. 로컬 MinIO에서 첫 실행 시 버킷이 없을 수 있어 자동 생성을 시도합니다.
     */
    @PostConstruct
    public void ensureBucketExists() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucketName).build());
            log.info("Storage bucket '{}' exists", bucketName);
        } catch (NoSuchBucketException e) {
            log.info("Creating storage bucket '{}'", bucketName);
            try {
                s3Client.createBucket(CreateBucketRequest.builder().bucket(bucketName).build());
            } catch (BucketAlreadyOwnedByYouException | BucketAlreadyExistsException alreadyExists) {
                log.info("Storage bucket '{}' already exists", bucketName);
            } catch (S3Exception | SdkClientException ex) {
                log.warn("Could not create bucket '{}': {}", bucketName, ex.getMessage());
            }
        } catch (S3Exception | SdkClientException e) {
            log.warn("Could not verify bucket existence: {}", e.getMessage());
        }
    }

    @Override
    public String generateUploadUrl(String fileKey, String contentType) {
        try {
            PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofSeconds(presignedUrlExpiry))
                    .putObjectRequest(b -> b.bucket(bucketName).key(fileKey).contentType(contentType))
                    .build();

            return s3Presigner.presignPutObject(presignRequest).url().toString();
        } catch (S3Exception | SdkClientException e) {
            log.error("Failed to generate upload URL for key: {}", fileKey, e);
            throw new BusinessException(ErrorCode.STORAGE_UPLOAD_FAILED, e);
        }
    }

    @Override
    public String generateUploadUrl(String fileKey, String contentType, long contentLength) {
        if (contentLength <= 0) {
            return generateUploadUrl(fileKey, contentType);
        }
        try {
            // Content-Length를 서명에 포함해 선언 크기보다 큰 바이트로 교체할 수 없게 한다.
            PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofSeconds(presignedUrlExpiry))
                    .putObjectRequest(b -> b.bucket(bucketName).key(fileKey)
                            .contentType(contentType).contentLength(contentLength))
                    .build();
            return s3Presigner.presignPutObject(presignRequest).url().toString();
        } catch (S3Exception | SdkClientException e) {
            log.error("Failed to generate upload URL for key: {}", fileKey, e);
            throw new BusinessException(ErrorCode.STORAGE_UPLOAD_FAILED, e);
        }
    }

    @Override
    public String generateDownloadUrl(String fileKey) {
        try {
            GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofSeconds(presignedUrlExpiry))
                    .getObjectRequest(b -> b.bucket(bucketName).key(fileKey))
                    .build();

            return s3Presigner.presignGetObject(presignRequest).url().toString();
        } catch (S3Exception | SdkClientException e) {
            log.error("Failed to generate download URL for key: {}", fileKey, e);
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND, e);
        }
    }

    @Override
    public byte[] getObjectBytes(String fileKey) {
        try {
            GetObjectRequest req = GetObjectRequest.builder()
                    .bucket(bucketName)
                    .key(fileKey)
                    .build();
            ResponseBytes<GetObjectResponse> bytes = s3Client.getObjectAsBytes(req);
            return bytes.asByteArray();
        } catch (S3Exception | SdkClientException e) {
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND, e);
        }
    }

    @Override
    public boolean objectExists(String fileKey) {
        try {
            s3Client.headObject(HeadObjectRequest.builder().bucket(bucketName).key(fileKey).build());
            return true;
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return false;
            }
            log.error("headObject failed for key: {}", fileKey, e);
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND, e);
        } catch (SdkClientException e) {
            throw new BusinessException(ErrorCode.STORAGE_FILE_NOT_FOUND, e);
        }
    }

    @Override
    public void putObject(String fileKey, byte[] data, String contentType) {
        try {
            PutObjectRequest req = PutObjectRequest.builder()
                    .bucket(bucketName)
                    .key(fileKey)
                    .contentType(contentType)
                    .build();
            s3Client.putObject(req, RequestBody.fromBytes(data));
        } catch (S3Exception | SdkClientException e) {
            throw new BusinessException(ErrorCode.STORAGE_UPLOAD_FAILED, e);
        }
    }

    @Override
    public void deleteObject(String fileKey) {
        try {
            DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                    .bucket(bucketName)
                    .key(fileKey)
                    .build();
            s3Client.deleteObject(deleteRequest);
        } catch (S3Exception | SdkClientException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, e);
        }
    }

    /**
     * prefix로 시작하는 모든 키를 조회해 삭제합니다. 실패 시 로그만 남기고 삼킵니다(자산 삭제 플로우 전체 실패 방지).
     */
    @Override
    public void deleteByPrefix(String prefix) {
        String p = prefix == null ? "" : prefix.trim();
        if (p.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "prefix는 필수입니다.");
        }
        String normalized = p.endsWith("/") ? p : p + "/";

        try {
            String token = null;
            do {
                ListObjectsV2Response res = listByPrefixPage(normalized, token);
                deleteListedObjects(res);
                boolean hasMore = Boolean.TRUE.equals(res.isTruncated());
                token = hasMore ? res.nextContinuationToken() : null;
            } while (token != null && !token.isBlank());
        } catch (S3Exception | SdkClientException e) {
            log.warn("Failed to delete objects by prefix '{}': {}", normalized, e.getMessage());
        }
    }

    private ListObjectsV2Response listByPrefixPage(String normalizedPrefix, String continuationToken) {
        ListObjectsV2Request.Builder req = ListObjectsV2Request.builder()
                .bucket(bucketName)
                .prefix(normalizedPrefix)
                .maxKeys(1000);
        if (continuationToken != null && !continuationToken.isBlank()) {
            req.continuationToken(continuationToken);
        }
        return s3Client.listObjectsV2(req.build());
    }

    private void deleteListedObjects(ListObjectsV2Response res) {
        if (res == null || res.contents() == null || res.contents().isEmpty()) {
            return;
        }
        List<ObjectIdentifier> ids = new ArrayList<>(res.contents().size());
        for (var o : res.contents()) {
            if (o == null || o.key() == null || o.key().isBlank()) {
                continue;
            }
            ids.add(ObjectIdentifier.builder().key(o.key()).build());
        }
        if (ids.isEmpty()) {
            return;
        }
        DeleteObjectsRequest del = DeleteObjectsRequest.builder()
                .bucket(bucketName)
                .delete(b -> b.objects(ids).quiet(true))
                .build();
        s3Client.deleteObjects(del);
    }
}
