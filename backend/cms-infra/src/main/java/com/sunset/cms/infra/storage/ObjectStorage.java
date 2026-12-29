package com.sunset.cms.infra.storage;

/**
 * ObjectStorage 인터페이스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public interface ObjectStorage {

    /**
     * S3 호환 스토리지에서 클라이언트가 직접 PUT할 수 있도록 <b>Presigned URL</b>을 발급합니다.
     * <p>로컬 디스크 구현체는 지원하지 않으며 예외를 던집니다. 로컬에서는 Author의 서명 URL({@code /api/storage/content})을 사용합니다.</p>
     *
     * @param fileKey     스토리지 내 객체 키
     * @param contentType 업로드 시 Content-Type (예: image/png)
     * @return 서명된 HTTPS URL 문자열
     */
    String generateUploadUrl(String fileKey, String contentType);

    /** 선언 크기를 서명에 묶은 업로드 URL. contentLength가 0 이하이면 크기 미고정으로 발급한다. */
    default String generateUploadUrl(String fileKey, String contentType, long contentLength) {
        return generateUploadUrl(fileKey, contentType);
    }

    /**
     * S3 호환 스토리지에서 클라이언트가 직접 GET할 수 있도록 <b>Presigned URL</b>을 발급합니다.
     * <p>로컬 디스크 구현체는 지원하지 않으며 예외를 던집니다.</p>
     */
    String generateDownloadUrl(String fileKey);

    /**
     * 애플리케이션 서버가 스토리지에서 객체를 읽어 <b>바이트 배열</b>로 가져옵니다 (렌디션 처리 등).
     */
    byte[] getObjectBytes(String fileKey);

    /**
     * 객체 존재 여부(바이트를 읽지 않음). Presigned URL 발급 전 키 후보 선택 등에 사용한다.
     */
    boolean objectExists(String fileKey);

    /**
     * 서버가 스토리지에 바이트를 직접 씁니다 (로컬 업로드 API, 렌디션 산출물 저장 등).
     */
    void putObject(String fileKey, byte[] data, String contentType);

    /**
     * 단일 객체를 삭제합니다. 없으면 S3는 보통 idempotent하게 성공 처리됩니다.
     */
    void deleteObject(String fileKey);

    /**
     * 주어진 <b>prefix</b> 아래 모든 객체를 삭제합니다(폴더 단위 정리).
     * <p>끝에 {@code /}를 붙여 “디렉터리”처럼 쓰는 것이 안전합니다. 자산 영구삭제 시 같은 UUID 폴더 전체를 지울 때 사용합니다.</p>
     */
    void deleteByPrefix(String prefix);

    /**
     * 서버 사이드에서 객체를 다른 키로 복사합니다.
     * <p>
     * 기본 구현은 {@link #getObjectBytes(String)} + {@link #putObject(String, byte[], String)}로 동작합니다.
     * 스토리지 구현체가 네이티브 copy API(S3 CopyObject 등)를 지원하면 override할 수 있습니다.
     * </p>
     */
    default void copyObject(String sourceFileKey, String targetFileKey, String contentType) {
        byte[] bytes = getObjectBytes(sourceFileKey);
        putObject(targetFileKey, bytes, contentType);
    }
}
