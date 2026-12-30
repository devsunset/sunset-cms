package com.sunset.cms.author.asset.asset.mapper;

import com.sunset.cms.author.asset.asset.dto.response.AssetInternalResponse;

import com.sunset.cms.author.asset.asset.dto.response.AssetFolderNodeInternalResponse;

import com.sunset.cms.author.asset.asset.dto.request.AssetInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetBinaryUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetFromVersionUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetRenditionUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetVersionInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataFieldUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaInsertInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetMetadataSchemaUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetListInternalRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetApprovalLogInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetFacetCountInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataFieldInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetMetadataSchemaInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetVersionInternalResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetFolderNodeResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.dto.response.AssetStorageUuidInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

/**
 * AssetMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */
@Mapper
public interface AssetMapper {

    /** 왼쪽 폴더 트리 노드(그룹·부서·날짜 계층)와 건수. */
    List<AssetFolderNodeInternalResponse> selectFolders(@Param("groupCodeFilter") String groupCodeFilter);

    /** 활성 자산 건수(필터 동일). */
    long countAssets(@Param("filter") AssetListInternalRequest filter);

    /** 자산 목록 페이지. */
    List<AssetInternalResponse> selectAssets(
            @Param("filter") AssetListInternalRequest filter,
            @Param("offset") int offset,
            @Param("limit") int limit);

    /** 휴지통 자산 건수. */
    long countTrashAssets(@Param("filter") AssetListInternalRequest filter);

    /** 휴지통 목록 페이지. */
    List<AssetInternalResponse> selectTrashAssets(
            @Param("filter") AssetListInternalRequest filter,
            @Param("offset") int offset,
            @Param("limit") int limit);

    /** 신규 자산 INSERT 후 행 반환. */
    AssetInternalResponse insertAndReturn(@Param("params") AssetInsertInternalRequest params);

    AssetInternalResponse selectById(@Param("id") Long id);

    /** 자산에 새로 지정 가능한(존재하고 활성) 분류인지 확인한다. */
    long countActiveAssetCategory(@Param("categoryId") Long categoryId);

    /** storageUuid(32 hex)가 포함된 file_key로 자산 1건 조회. */
    AssetStorageUuidInternalResponse selectByStorageUuid(@Param("storageUuid") String storageUuid);

    /** file_key로 자산의 그룹 코드 조회(opaque key 다운로드 권한 검증용). */
    String selectGroupCodeByFileKey(@Param("fileKey") String fileKey);

    /** file_key가 현재 자산 또는 자산 버전에 존재하는지 기준으로 그룹 코드 조회(버전 다운로드 권한 검증용). */
    String selectGroupCodeByAnyFileKey(@Param("fileKey") String fileKey);

    /** 마스터 메타데이터 부분 갱신 후 행 반환. */
    AssetInternalResponse updateAndReturn(@Param("params") AssetUpdateInternalRequest params);

    /** 바이너리(파일키·MIME·크기 등) 갱신 후 행 반환. */
    AssetInternalResponse updateBinaryAndReturn(@Param("params") AssetBinaryUpdateInternalRequest params);

    /** 버전 스냅샷을 현재 마스터에 반영 후 행 반환. */
    AssetInternalResponse updateFromVersionAndReturn(@Param("params") AssetFromVersionUpdateInternalRequest params);

    void updateTagsById(
            @Param("id") Long id,
            @Param("tags") List<String> tags,
            @Param("lastModifiedBy") String lastModifiedBy);

    /** 렌디션·처리 상태 갱신 후 행 반환. */
    AssetInternalResponse updateRenditionsAndReturn(@Param("params") AssetRenditionUpdateInternalRequest params);

    void softDeleteById(@Param("id") Long id, @Param("deletedBy") String deletedBy);

    void restoreById(@Param("id") Long id, @Param("restoredBy") String restoredBy);

    /** 물리 삭제(휴지통에서 영구삭제 시). */
    void deleteById(@Param("id") Long id);

    Integer selectMaxAssetVersionNo(@Param("assetId") long assetId);

    List<AssetVersionInternalResponse> selectAssetVersions(@Param("assetId") long assetId);

    AssetVersionInternalResponse selectAssetVersionByNo(@Param("assetId") long assetId, @Param("versionNo") int versionNo);

    AssetVersionInternalResponse insertAssetVersionAndReturn(@Param("params") AssetVersionInsertInternalRequest params);

    void updateCurrentVersionNo(
            @Param("assetId") long assetId,
            @Param("currentVersionNo") int currentVersionNo,
            @Param("lastModifiedBy") String lastModifiedBy);

    Integer selectMaxAssetMetadataChangeNo(@Param("assetId") long assetId);

    /** 커스텀 메타데이터 변경 이력 스냅샷 저장. */
    void insertAssetMetadataHistory(
            @Param("assetId") long assetId,
            @Param("changeNo") int changeNo,
            @Param("metadataSnapshot") java.util.Map<String, Object> metadataSnapshot,
            @Param("comment") String comment,
            @Param("createdBy") String createdBy
    );

    List<AssetFacetCountInternalResponse> facetApprovalStatus(@Param("filter") AssetListInternalRequest filter);

    List<AssetFacetCountInternalResponse> facetFileType(@Param("filter") AssetListInternalRequest filter);

    List<AssetFacetCountInternalResponse> facetMimeTypeTopN(@Param("filter") AssetListInternalRequest filter, @Param("limit") int limit);

    /** 업로드일이 {@code [from, toExclusive)} 에 속하는 자산 건수. */
    long countUploadedDateRange(
            @Param("filter") AssetListInternalRequest filter,
            @Param("from") LocalDate from,
            @Param("toExclusive") LocalDate toExclusive);

    AssetMetadataSchemaInternalResponse selectEnabledMetadataSchemaByMimeExact(@Param("mimeType") String mimeType);

    AssetMetadataSchemaInternalResponse selectEnabledMetadataSchemaByMimePrefix(@Param("mimeType") String mimeType);

    AssetMetadataSchemaInternalResponse selectEnabledDefaultMetadataSchema();

    List<AssetMetadataFieldInternalResponse> selectEnabledMetadataFieldsBySchemaId(@Param("schemaId") long schemaId);

    List<AssetMetadataSchemaInternalResponse> selectAllMetadataSchemas();

    AssetMetadataSchemaInternalResponse selectMetadataSchemaById(@Param("id") long id);

    AssetMetadataSchemaInternalResponse insertMetadataSchemaAndReturn(@Param("params") AssetMetadataSchemaInsertInternalRequest params);

    AssetMetadataSchemaInternalResponse updateMetadataSchemaAndReturn(@Param("params") AssetMetadataSchemaUpdateInternalRequest params);

    void deleteMetadataSchemaById(@Param("id") long id);

    List<AssetMetadataFieldInternalResponse> selectMetadataFieldsBySchemaId(@Param("schemaId") long schemaId);

    AssetMetadataFieldInternalResponse insertMetadataFieldAndReturn(@Param("params") AssetMetadataFieldInsertInternalRequest params);

    AssetMetadataFieldInternalResponse updateMetadataFieldAndReturn(@Param("params") AssetMetadataFieldUpdateInternalRequest params);

    void deleteMetadataFieldById(@Param("schemaId") long schemaId, @Param("id") long id);

    void insertAssetApprovalLog(
            @Param("assetId") long assetId,
            @Param("action") String action,
            @Param("fromStatus") String fromStatus,
            @Param("toStatus") String toStatus,
            @Param("comment") String comment,
            @Param("actorUserId") String actorUserId);

    List<AssetApprovalLogInternalResponse> selectAssetApprovalLogsByAssetId(
            @Param("assetId") long assetId, @Param("limit") int limit);

    void updateAssetApprovalStatus(
            @Param("id") long id,
            @Param("approvalStatus") String approvalStatus,
            @Param("lastModifiedBy") String lastModifiedBy);
}

