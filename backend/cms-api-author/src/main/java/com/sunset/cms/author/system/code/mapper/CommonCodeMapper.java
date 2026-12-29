package com.sunset.cms.author.system.code.mapper;

import com.sunset.cms.author.system.code.dto.row.CommonCodeGroupRow;
import com.sunset.cms.author.system.code.dto.row.CommonCodeItemRow;
import com.sunset.cms.author.system.code.dto.row.CommonCodeTreeRow;
import com.sunset.cms.author.system.code.dto.params.CommonCodeGroupPatchParams;
import com.sunset.cms.author.system.code.dto.params.CommonCodeItemCreateParams;
import com.sunset.cms.author.system.code.dto.params.CommonCodeItemPatchParams;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * CommonCodeMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface CommonCodeMapper {

    long countGroups(
            @Param("enabled") Boolean enabled,
            @Param("searchText") String searchText,
            @Param("includeSystemOnly") boolean includeSystemOnly);

    List<CommonCodeGroupRow> selectGroupsPaged(
            @Param("enabled") Boolean enabled,
            @Param("searchText") String searchText,
            @Param("includeSystemOnly") boolean includeSystemOnly,
            @Param("offset") int offset,
            @Param("limit") int limit);

    CommonCodeGroupRow selectGroupById(
            @Param("id") long id,
            @Param("includeSystemOnly") boolean includeSystemOnly);

    CommonCodeGroupRow selectGroupByKey(
            @Param("groupKey") String groupKey,
            @Param("includeSystemOnly") boolean includeSystemOnly);

    long countGroupByKey(@Param("groupKey") String groupKey);

    /**
     * 신규 그룹을 목록 맨 뒤에 두기 위한 다음 sort_order (빈 테이블이면 0).
     */
    int selectNextGroupSortOrder();

    int insertGroup(
            @Param("groupKey") String groupKey,
            @Param("groupName") String groupName,
            @Param("description") String description,
            @Param("codeDivision") String codeDivision,
            @Param("systemOnly") boolean systemOnly,
            @Param("enabled") boolean enabled,
            @Param("sortOrder") int sortOrder);

    int updateGroupPatch(@Param("p") CommonCodeGroupPatchParams p);

    int updateGroupSortOrder(@Param("id") long id, @Param("sortOrder") int sortOrder);

    long countItemsByGroupAndCode(@Param("groupId") long groupId, @Param("code") String code);

    /**
     * 동일 그룹·동일 parent(루트면 parent_id IS NULL)에서 목록 맨 뒤에 둘 다음 sort_order.
     */
    int selectNextItemSortOrder(@Param("groupId") long groupId, @Param("parentId") Long parentId);

    CommonCodeItemRow selectItemById(
            @Param("id") long id,
            @Param("includeSystemOnly") boolean includeSystemOnly);

    CommonCodeItemRow selectItemByGroupAndCode(
            @Param("groupId") long groupId,
            @Param("code") String code,
            @Param("includeSystemOnly") boolean includeSystemOnly);

    List<CommonCodeItemRow> selectItemsByParent(
            @Param("groupId") long groupId,
            @Param("parentId") Long parentId,
            @Param("enabled") Boolean enabled,
            @Param("includeSystemOnly") boolean includeSystemOnly);

    int insertItem(@Param("p") CommonCodeItemCreateParams p);

    int updateItemPatch(@Param("p") CommonCodeItemPatchParams p);

    int updateItemSortOrder(@Param("id") long id, @Param("sortOrder") int sortOrder);

    /**
     * parentCandidate에서 루트까지 거슬러 올라가며 selfId가 등장하면 순환 참조.
     * @return 1 이상이면 순환 위험(거부)
     */
    long countCycleByParentCandidate(@Param("selfId") long selfId, @Param("parentCandidateId") long parentCandidateId);

    long countItemsByGroupId(@Param("groupId") long groupId);

    long countChildItems(@Param("parentId") long parentId);

    /** 사용자·자산·그룹 멤버십/권한 등 다른 데이터가 이 코드를 참조하는 건수. */
    long countItemReferences(@Param("id") long id);

    int deleteItem(@Param("id") long id);

    int deleteGroup(@Param("id") long id);

    List<CommonCodeTreeRow> selectTreeByGroup(
            @Param("groupId") long groupId,
            @Param("includeSystemOnly") boolean includeSystemOnly);
}

