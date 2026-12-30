package com.sunset.cms.author.content.taxonomy.mapper;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyGroupInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyContentInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomySearchInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyTreeNodeInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyGroupCreateInternalRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeCreateInternalRequest;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * TaxonomyMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface TaxonomyMapper {

    List<TaxonomyGroupInternalResponse> selectGroups(@Param("enabled") Boolean enabled);

    TaxonomyGroupInternalResponse selectGroupById(@Param("id") long id);

    long countGroupByCode(@Param("code") String code);

    int selectNextGroupSortOrder();

    int insertGroup(
            @Param("p") TaxonomyGroupCreateInternalRequest p,
            @Param("idHolder") Map<String, Object> idHolder);

    int updateGroup(
            @Param("id") long id,
            @Param("code") String code,
            @Param("name") String name,
            @Param("description") String description,
            @Param("enabled") boolean enabled,
            @Param("sortOrder") int sortOrder);

    int updateGroupEnabled(@Param("id") long id, @Param("enabled") boolean enabled);

    long countNodesByGroup(@Param("groupId") long groupId);

    // Nodes
    TaxonomyNodeInternalResponse selectNodeById(@Param("id") long id);

    long countNodeByGroupAndCode(@Param("groupId") long groupId, @Param("code") String code);

    long countNodesByGroupAndCodeExcluding(
            @Param("groupId") long groupId,
            @Param("code") String code,
            @Param("excludeId") Long excludeId);

    int selectNextNodeSortOrder(@Param("groupId") long groupId, @Param("parentId") Long parentId);

    int insertNode(
            @Param("p") TaxonomyNodeCreateInternalRequest p,
            @Param("idHolder") Map<String, Object> idHolder);

    int updateNode(
            @Param("id") long id,
            @Param("code") String code,
            @Param("name") String name,
            @Param("description") String description,
            @Param("enabled") boolean enabled,
            @Param("sortOrder") int sortOrder);

    int updateNodeMove(
            @Param("id") long id,
            @Param("parentId") Long parentId,
            @Param("sortOrder") int sortOrder);

    int shiftSortOrderSameParentDown(
            @Param("groupId") long groupId,
            @Param("parentId") Long parentId,
            @Param("fromExclusive") int fromExclusive,
            @Param("toInclusive") int toInclusive);

    int shiftSortOrderSameParentUp(
            @Param("groupId") long groupId,
            @Param("parentId") Long parentId,
            @Param("fromInclusive") int fromInclusive,
            @Param("toExclusive") int toExclusive);

    int closeGapAfterMoveOut(
            @Param("groupId") long groupId,
            @Param("parentId") Long parentId,
            @Param("movedSortOrder") int movedSortOrder);

    int makeRoomBeforeMoveIn(
            @Param("groupId") long groupId,
            @Param("parentId") Long parentId,
            @Param("newSortOrder") int newSortOrder);

    int updateNodeEnabled(@Param("id") long id, @Param("enabled") boolean enabled);

    long countChildNodes(@Param("id") long id);

    List<TaxonomyTreeNodeInternalResponse> selectChildren(
            @Param("groupId") long groupId,
            @Param("parentId") Long parentId,
            @Param("enabled") Boolean enabled);

    List<TaxonomySearchInternalResponse> searchNodes(
            @Param("groupId") long groupId,
            @Param("q") String q,
            @Param("enabled") Boolean enabled,
            @Param("limit") int limit);

    // Closure helpers
    long countCycleRisk(@Param("groupId") long groupId, @Param("ancestorId") long ancestorId, @Param("descendantId") long descendantId);

    int insertClosureSelf(@Param("groupId") long groupId, @Param("id") long id);

    int insertClosureFromParent(@Param("groupId") long groupId, @Param("id") long id, @Param("parentId") long parentId);

    int deleteExternalAncestorLinksForSubtree(@Param("groupId") long groupId, @Param("rootId") long rootId);

    int insertClosureForMove(@Param("groupId") long groupId, @Param("rootId") long rootId, @Param("newParentId") long newParentId);

    // Mapping helpers (for hard delete checks)
    long countContentMappings(@Param("taxonomyId") long taxonomyId);

    long countContentsByTaxonomy(
            @Param("groupId") long groupId,
            @Param("taxonomyId") long taxonomyId,
            @Param("includeDescendants") boolean includeDescendants);

    List<TaxonomyContentInternalResponse> selectContentsByTaxonomyPaged(
            @Param("groupId") long groupId,
            @Param("taxonomyId") long taxonomyId,
            @Param("includeDescendants") boolean includeDescendants,
            @Param("offset") int offset,
            @Param("limit") int limit);

    int deleteNodeHard(@Param("id") long id);

    int deleteGroupHard(@Param("id") long id);
}

