package com.sunset.cms.author.site.quality.mapper;

import com.sunset.cms.author.site.quality.dto.response.PublishedContentInternalResponse;
import com.sunset.cms.author.site.quality.dto.response.QualityCheckIssueInternalResponse;
import com.sunset.cms.author.site.quality.dto.response.QualityCheckRunInternalResponse;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * QualityCheckMapper 인터페이스.
 *
 * 점검 대상 발행 콘텐츠 조회와 실행 이력·문제 목록 저장/조회를 담당한다.
 */
@Mapper
public interface QualityCheckMapper {

    /** 점검 대상: 발행 중이고 휴지통·만료가 아닌 콘텐츠 전체. */
    List<PublishedContentInternalResponse> selectPublishedContents();

    /** 내부 링크 유효 경로 판정용 사이트 노드 경로 전체(선행 슬래시 없음, 루트는 빈 문자열). */
    List<String> selectSiteNodePaths();

    /** 존재하는(삭제되지 않은) 자산 ID만 골라 반환한다. */
    List<Long> selectExistingAssetIds(@Param("assetIds") List<Long> assetIds);

    /** 스토리지 UUID가 파일 키에 포함된 자산의 파일 키를 반환한다. */
    List<String> selectAssetFileKeysByUuids(@Param("assetUuids") List<String> assetUuids);

    /** 오래된 RUNNING 실행을 FAILED로 정리한다(중단된 실행이 새 실행을 막지 않게). */
    int failStaleRunningRuns(@Param("checkType") String checkType);

    /** 같은 종류 점검이 실행 중인지 확인한다. */
    int countRunningRuns(@Param("checkType") String checkType);

    /** INSERT 후 생성된 ID는 idHolder.id에 설정된다. */
    int insertRun(
            @Param("checkType") String checkType,
            @Param("includeExternal") boolean includeExternal,
            @Param("createdBy") String createdBy,
            @Param("idHolder") Map<String, Object> idHolder);

    int completeRun(
            @Param("runId") long runId,
            @Param("contentCount") int contentCount,
            @Param("targetCount") int targetCount,
            @Param("issueCount") int issueCount,
            @Param("errorCount") int errorCount,
            @Param("warningCount") int warningCount,
            @Param("skippedCount") int skippedCount);

    int failRun(@Param("runId") long runId);

    int insertIssues(@Param("runId") long runId, @Param("issues") List<Map<String, Object>> issues);

    /** 종류별 최근 keep건만 남기고 오래된 실행을 지운다(문제 목록은 FK CASCADE). */
    int deleteOldRuns(@Param("checkType") String checkType, @Param("keep") int keep);

    QualityCheckRunInternalResponse selectLatestCompletedRun(@Param("checkType") String checkType);

    List<QualityCheckIssueInternalResponse> selectIssuesByRunId(@Param("runId") long runId);
}
