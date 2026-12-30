package com.sunset.cms.author.content.approval.mapper;

import com.sunset.cms.author.content.approval.dto.response.ApprovalLineStageApproverFlatInternalResponse;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * ApprovalLineMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ApprovalLineMapper {

    Long selectUserDefaultLineId(@Param("ownerUserId") String ownerUserId);

    /** After INSERT, generated line PK is set on {@code idHolder.id}. */
    void insertUserDefaultLineAndReturnId(
            @Param("ownerUserId") String ownerUserId,
            @Param("name") String name,
            @Param("idHolder") Map<String, Object> idHolder);

    void updateLineName(@Param("approvalLineId") long approvalLineId, @Param("name") String name);

    void deleteStagesByLineId(@Param("approvalLineId") long approvalLineId);

    /** After INSERT, generated stage PK is set on {@code idHolder.id}. */
    void insertStageAndReturnId(
            @Param("approvalLineId") long approvalLineId,
            @Param("stageNo") int stageNo,
            @Param("rule") String rule,
            @Param("idHolder") Map<String, Object> idHolder);

    void insertStageApprover(
            @Param("stageId") long stageId,
            @Param("approverUserId") String approverUserId,
            @Param("sortOrder") int sortOrder
    );

    long countUsersByIds(@Param("ids") List<String> ids);

    List<ApprovalLineStageApproverFlatInternalResponse> selectUserDefaultLineFlat(@Param("ownerUserId") String ownerUserId);
}
