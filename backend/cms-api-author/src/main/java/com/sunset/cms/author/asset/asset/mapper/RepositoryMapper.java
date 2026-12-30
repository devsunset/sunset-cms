package com.sunset.cms.author.asset.asset.mapper;

import com.sunset.cms.author.asset.asset.dto.response.AssetAccessibleGroupItemInternalResponse;

import com.sunset.cms.author.asset.asset.dto.response.AssetAccessibleGroupItemResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * RepositoryMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */
@Mapper
public interface RepositoryMapper {

    /** 코드가 활성 그룹이면 그대로 반환, 아니면 null. */
    String selectEnabledRepositoryByCode(@Param("code") String code);

    /** 활성 그룹 중 정렬상 첫 코드(폴백용). */
    String selectFirstEnabledRepositoryCode();

    /** 활성화된 전체 그룹 code·name(정렬). SUPER_ADMIN 저장소 라벨용. */
    List<AssetAccessibleGroupItemInternalResponse> selectAllEnabledRepositoriesOrdered();

    /** 사용자별 활성 그룹 code·name(정렬). 저장소 라벨용. */
    List<AssetAccessibleGroupItemInternalResponse> selectEnabledRepositoriesByUserId(@Param("userId") String userId);

    /**
     * 기본 활성 그룹 코드(멤버십 is_default → 첫 멤버십 → 레거시 group_id).
     */
    String selectRepositoryByUserId(@Param("userId") String userId);

    /**
     * 사용자가 해당 그룹 코드에 활성 멤버십(또는 레거시 group_id 일치)인지 여부.
     */
    boolean existsEnabledMembershipForUserAndRepository(
            @Param("userId") String userId, @Param("groupCode") String groupCode);
}
