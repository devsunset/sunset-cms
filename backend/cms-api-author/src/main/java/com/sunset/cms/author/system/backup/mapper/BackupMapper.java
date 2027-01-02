package com.sunset.cms.author.system.backup.mapper;

import com.sunset.cms.author.system.backup.dto.request.BackupAssetWriteRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupContentWriteRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupHistoryInsertInternalRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupRevisionWriteRequest;
import com.sunset.cms.author.system.backup.dto.response.BackupAssetInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupAssetKeyInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupContentInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupContentKeyInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupHistoryInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRevisionInternalResponse;
import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 백업·복원 데이터 접근 계약.
 *
 * <p>내보내기는 마스터·리비전·자산 메타데이터 전체 행을 읽고, 복원은 파일의 ID를
 * 그대로 유지해 넣거나 갱신한다. 명시 ID 삽입 뒤에는 {@link #resetSequences()}로
 * 시퀀스를 현재 최대값에 맞춰 이후 신규 행의 PK 충돌을 막는다.</p>
 */
@Mapper
public interface BackupMapper {

    List<BackupContentInternalResponse> selectAllContents(@Param("includeTrashed") boolean includeTrashed);

    List<BackupRevisionInternalResponse> selectAllRevisions(@Param("includeTrashed") boolean includeTrashed);

    List<BackupAssetInternalResponse> selectAllAssets();

    long countContents();

    long countTrashedContents();

    long countAssets();

    List<BackupHistoryInternalResponse> selectHistory(@Param("limit") int limit);

    LocalDateTime selectLastHistoryAt(@Param("action") String action);

    void insertHistory(@Param("req") BackupHistoryInsertInternalRequest req);

    // 복원 계획용 기존 키·참조 존재 여부
    List<BackupContentKeyInternalResponse> selectContentKeys();

    List<BackupAssetKeyInternalResponse> selectAssetKeys();

    List<Long> selectSiteNodeIds();

    List<Long> selectContentTypeIds();

    List<String> selectUserIds();

    List<Long> selectAssetGroupIds();

    List<Long> selectAssetCategoryIds();

    /** 콘텐츠별 기존 리비전 (id, version) 쌍. version 충돌 시 기존 행을 갱신하기 위해 쓴다. */
    List<BackupRevisionInternalResponse> selectRevisionKeys();

    void insertContent(@Param("req") BackupContentWriteRequest req);

    void updateContent(@Param("req") BackupContentWriteRequest req);

    void insertRevision(@Param("req") BackupRevisionWriteRequest req);

    void updateRevision(@Param("req") BackupRevisionWriteRequest req);

    void setActiveRevisionId(@Param("contentId") Long contentId,
                             @Param("activeRevisionId") Long activeRevisionId);

    void insertAsset(@Param("req") BackupAssetWriteRequest req);

    void updateAsset(@Param("req") BackupAssetWriteRequest req);

    /** 명시 ID 복원 뒤 콘텐츠·리비전·자산 시퀀스를 최대 ID에 맞춘다. */
    List<Long> resetSequences();
}
