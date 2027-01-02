package com.sunset.cms.author.system.backup.service.support;

import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.author.content.content.service.support.ContentSupport;
import com.sunset.cms.author.system.backup.mapper.BackupMapper;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.ParsedBackup;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.AssetAction;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.ContentAction;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Mode;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Plan;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.RevisionAction;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.system.backup.service.BackupSnapshotService;

/**
 * 복원 실행. 전체가 한 트랜잭션이라 중간에 실패하면 아무것도 적용되지 않는다(롤백).
 * 계획은 트랜잭션 안에서 최신 DB 상태로 다시 세워 미리보기 이후의 변경과도 맞춘다.
 */
@Service
@RequiredArgsConstructor
public class BackupRestoreExecutor {

    private final BackupMapper backupMapper;
    private final BackupRestorePlanner planner;
    private final AuthorContentDeployEventMapper contentDeployEventMapper;

    /** 적용 결과와 캐시 무효화가 필요한 발행 슬러그. */
    public record Applied(Plan plan, List<String> publishedSlugs) {
    }

    @Transactional
    public Applied apply(ParsedBackup parsed, Mode mode, String actorUserId) {
        Plan plan = planner.plan(parsed, BackupSnapshotService.loadExistence(backupMapper), mode, actorUserId);
        List<String> publishedSlugs = new ArrayList<>();
        try {
            List<ContentAction> contents = new ArrayList<>(plan.contents());
            contents.sort(Comparator.comparing(action -> action.request().id()));
            for (ContentAction action : contents) {
                if (action.create()) {
                    backupMapper.insertContent(action.request());
                } else {
                    // 활성 리비전 FK가 기존 리비전을 가리킬 수 있어 먼저 비우고 나중에 맞춘다.
                    backupMapper.setActiveRevisionId(action.request().id(), null);
                    backupMapper.updateContent(action.request());
                }
                for (RevisionAction revision : action.revisions()) {
                    if (revision.create()) {
                        backupMapper.insertRevision(revision.request());
                    } else {
                        backupMapper.updateRevision(revision.request());
                    }
                }
                backupMapper.setActiveRevisionId(action.request().id(), action.activeRevisionId());
                if (ContentSupport.SERVICE_PUBLISHED.equals(action.request().serviceStatus())
                        && action.request().deletedAt() == null
                        && action.request().slug() != null) {
                    publishedSlugs.add(action.request().slug());
                    Map<String, Object> payload = new HashMap<>();
                    payload.put(ContentSupport.PAYLOAD_KEY_CONTENT_ID, action.request().id());
                    payload.put("slug", action.request().slug());
                    contentDeployEventMapper.insert(
                            ContentSupport.CONTENT_DEPLOY_SUBJECT_TYPE,
                            action.request().id(),
                            ContentSupport.CONTENT_DEPLOY_EVENT_SEARCH_INDEX_UPSERT,
                            payload);
                }
            }
            List<AssetAction> assets = new ArrayList<>(plan.assets());
            assets.sort(Comparator.comparing(action -> action.request().id()));
            for (AssetAction action : assets) {
                if (action.create()) {
                    backupMapper.insertAsset(action.request());
                } else {
                    backupMapper.updateAsset(action.request());
                }
            }
            backupMapper.resetSequences();
        } catch (DuplicateKeyException e) {
            // 계획 단계에서 잡지 못한 동시 변경 충돌. 트랜잭션 전체가 롤백된다.
            throw new com.sunset.cms.common.exception.BusinessException(
                    com.sunset.cms.common.exception.ErrorCode.RESOURCE_CONFLICT,
                    "복원 중 다른 변경과 충돌해 전체를 되돌렸습니다. 미리보기를 다시 확인한 뒤 복원하세요.", e);
        }
        return new Applied(plan, publishedSlugs);
    }
}
