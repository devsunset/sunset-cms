package com.sunset.cms.author.system.backup.service;

import com.sunset.cms.author.system.backup.dto.response.BackupAssetInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupContentInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupHistoryResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRevisionInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupSummaryResponse;
import com.sunset.cms.author.system.backup.mapper.BackupMapper;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Existence;
import java.util.HashSet;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 백업 화면 조회와 내보내기 스냅샷. 한 트랜잭션에서 읽어 시점 일관성을 맞춘다. */
@Service
@RequiredArgsConstructor
public class BackupSnapshotService {

    private static final int MAX_HISTORY_LIMIT = 100;

    private final BackupMapper backupMapper;

    /** 내보내기 원본 행 묶음. */
    public record Snapshot(
            List<BackupContentInternalResponse> contents,
            List<BackupRevisionInternalResponse> revisions,
            List<BackupAssetInternalResponse> assets) {
    }

    @Transactional(readOnly = true)
    public Snapshot snapshot(boolean includeTrashedContents, boolean includeAssets) {
        return new Snapshot(
                backupMapper.selectAllContents(includeTrashedContents),
                backupMapper.selectAllRevisions(includeTrashedContents),
                includeAssets ? backupMapper.selectAllAssets() : List.of());
    }

    @Transactional(readOnly = true)
    public BackupSummaryResponse summary() {
        return new BackupSummaryResponse(
                backupMapper.countContents(),
                backupMapper.countTrashedContents(),
                backupMapper.countAssets(),
                backupMapper.selectLastHistoryAt("EXPORT"),
                backupMapper.selectLastHistoryAt("RESTORE"));
    }

    @Transactional(readOnly = true)
    public List<BackupHistoryResponse> history(int limit) {
        int normalized = Math.min(MAX_HISTORY_LIMIT, Math.max(1, limit));
        return backupMapper.selectHistory(normalized).stream()
                .map(BackupHistoryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public Existence existence() {
        return loadExistence(backupMapper);
    }

    public static Existence loadExistence(BackupMapper mapper) {
        return new Existence(
                mapper.selectContentKeys(),
                mapper.selectAssetKeys(),
                mapper.selectRevisionKeys(),
                new HashSet<>(mapper.selectSiteNodeIds()),
                new HashSet<>(mapper.selectContentTypeIds()),
                new HashSet<>(mapper.selectUserIds()),
                new HashSet<>(mapper.selectAssetGroupIds()),
                new HashSet<>(mapper.selectAssetCategoryIds()));
    }
}
