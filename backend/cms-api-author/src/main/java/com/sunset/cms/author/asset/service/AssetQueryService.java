package com.sunset.cms.author.asset.service;

import com.sunset.cms.author.asset.dto.params.AssetListParams;
import com.sunset.cms.author.asset.dto.params.AssetListMode;
import com.sunset.cms.author.asset.dto.request.AssetListFilterRequest;
import com.sunset.cms.author.asset.dto.response.AssetAccessibleGroupItemResponse;
import com.sunset.cms.author.asset.dto.response.AssetAccessibleGroupsResponse;
import com.sunset.cms.author.asset.dto.response.AssetFacetItemResponse;
import com.sunset.cms.author.asset.dto.response.AssetFacetsResponse;
import com.sunset.cms.author.asset.dto.response.AssetFolderNodeResponse;
import com.sunset.cms.author.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.dto.response.AssetUploadedDateRangeBucketResponse;
import com.sunset.cms.author.asset.dto.row.AssetFacetCountRow;
import com.sunset.cms.author.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.mapper.RepositoryMapper;
import com.sunset.cms.author.asset.service.support.AssetListParamsFactory;
import com.sunset.cms.author.asset.service.support.AssetTenantContext;
import com.sunset.cms.author.asset.service.support.AssetTenantResolver;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 자산 목록·Facet·폴더 트리·접근 가능 그룹 등 읽기 전용 조회.
 */
@Service
@RequiredArgsConstructor
/**
 * AssetQueryService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class AssetQueryService {

    private static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";
    private static final String ASSET_OTHER = "OTHER";

    private final AssetMapper assetMapper;
    private final RepositoryMapper repositoryMapper;
    private final AssetTenantResolver assetTenantResolver;

    /**
     * 로그인 사용자가 자산 업로드·목록에서 사용할 수 있는 저장소 그룹 코드(및 라벨)를 반환합니다.
     */
    @Transactional(readOnly = true)
    public AssetAccessibleGroupsResponse findAccessibleGroupCodes(Authentication authentication) {
        UserPrincipal principal = requirePrincipal(authentication);
        if (ROLE_SUPER_ADMIN.equals(principal.role())) {
            List<AssetAccessibleGroupItemResponse> groups =
                    Objects.requireNonNullElse(AssetAccessibleGroupItemResponse.fromList(repositoryMapper.selectAllEnabledRepositoriesOrdered()), List.of());
            List<String> codes = groups.stream().map(AssetAccessibleGroupItemResponse::code).toList();
            return new AssetAccessibleGroupsResponse(codes, true, groups);
        }
        String userId = principal.userId();
        if (userId == null || userId.isBlank()) {
            return new AssetAccessibleGroupsResponse(List.of(), false, List.of());
        }
        List<AssetAccessibleGroupItemResponse> groups =
                Objects.requireNonNullElse(AssetAccessibleGroupItemResponse.fromList(repositoryMapper.selectEnabledRepositoriesByUserId(userId)), List.of());
        List<String> codes = groups.stream().map(AssetAccessibleGroupItemResponse::code).toList();
        return new AssetAccessibleGroupsResponse(codes, false, groups);
    }

    /** 선택 테넌트 기준 왼쪽 탐색 폴더 트리(그룹·부서·날짜)를 조회합니다. */
    @Transactional(readOnly = true)
    public List<AssetFolderNodeResponse> findFolders(String groupCodeParam, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(groupCodeParam, authentication);
        return AssetFolderNodeResponse.fromList(assetMapper.selectFolders(tenant.groupCodeFilter()));
    }

    /** 활성 자산 목록 페이지(필터·정렬·페이징). */
    @Transactional(readOnly = true)
    public SearchResult<AssetResponse> findAssets(AssetListFilterRequest filter, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(filter.groupCode(), authentication);
        AssetListParams listFilter = AssetListParamsFactory.build(tenant, filter, AssetListMode.ACTIVE_LIST);
        int page = filter.pageOrDefault();
        int size = filter.sizeOrDefault();
        long total = assetMapper.countAssets(listFilter);
        int offset = page * size;
        List<AssetResponse> items = AssetResponse.fromList(assetMapper.selectAssets(listFilter, offset, size));
        return SearchResult.of(total, page, size, items);
    }

    /** 목록 필터와 동일 조건의 facet 집계(승인·파일유형·MIME·업로드일 버킷). */
    @Transactional(readOnly = true)
    public AssetFacetsResponse findAssetFacets(AssetListFilterRequest filter, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(filter.groupCode(), authentication);
        AssetListParams filterParams =
                AssetListParamsFactory.build(tenant, filter, AssetListMode.FACET);

        List<AssetFacetItemResponse> approval =
                assetMapper.facetApprovalStatus(filterParams).stream()
                        .map(r -> new AssetFacetItemResponse(r.value(), r.label(), r.count() == null ? 0L : r.count()))
                        .toList();

        List<AssetFacetItemResponse> fileTypes =
                assetMapper.facetFileType(filterParams).stream()
                        .map(r -> new AssetFacetItemResponse(r.value(), r.label(), r.count() == null ? 0L : r.count()))
                        .toList();

        List<AssetFacetItemResponse> mimeTop =
                buildMimeTypeTopN(filterParams, 5);

        List<AssetUploadedDateRangeBucketResponse> buckets =
                buildUploadedDateBuckets(filterParams);

        return new AssetFacetsResponse(approval, fileTypes, mimeTop, buckets);
    }

    private List<AssetFacetItemResponse> buildMimeTypeTopN(AssetListParams filter, int limit) {
        List<AssetFacetCountRow> top = assetMapper.facetMimeTypeTopN(filter, limit);
        long total = assetMapper.countAssets(filter);
        long topSum = top.stream().mapToLong(r -> r.count() == null ? 0L : r.count()).sum();
        long other = Math.max(0, total - topSum);
        List<AssetFacetItemResponse> out = new ArrayList<>();
        for (AssetFacetCountRow r : top) {
            out.add(new AssetFacetItemResponse(r.value(), r.label(), r.count() == null ? 0L : r.count()));
        }
        if (other > 0) {
            out.add(new AssetFacetItemResponse(ASSET_OTHER, "기타", other));
        }
        return out;
    }

    private List<AssetUploadedDateRangeBucketResponse> buildUploadedDateBuckets(AssetListParams filter) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate toExclusive = today.plusDays(1);

        LocalDate from7 = today.minusDays(6);
        long c7 = assetMapper.countUploadedDateRange(filter, from7, toExclusive);

        LocalDate from30 = today.minusDays(29);
        long c30 = assetMapper.countUploadedDateRange(filter, from30, toExclusive);

        LocalDate from90 = today.minusDays(89);
        long c90 = assetMapper.countUploadedDateRange(filter, from90, toExclusive);

        return List.of(
                new AssetUploadedDateRangeBucketResponse(
                        "LAST_7_DAYS", "최근 7일", from7.toString(), toExclusive.toString(), c7),
                new AssetUploadedDateRangeBucketResponse(
                        "LAST_30_DAYS", "최근 30일", from30.toString(), toExclusive.toString(), c30),
                new AssetUploadedDateRangeBucketResponse(
                        "LAST_90_DAYS", "최근 90일", from90.toString(), toExclusive.toString(), c90)
        );
    }

    /** 휴지통(소프트 삭제) 자산 목록 페이지. */
    @Transactional(readOnly = true)
    public SearchResult<AssetResponse> findTrashAssets(AssetListFilterRequest filter, Authentication authentication) {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(filter.groupCode(), authentication);
        AssetListParams listFilter = AssetListParamsFactory.build(tenant, filter, AssetListMode.TRASH_LIST);
        int page = filter.pageOrDefault();
        int size = filter.sizeOrDefault();
        long total = assetMapper.countTrashAssets(listFilter);
        int offset = page * size;
        List<AssetResponse> items = AssetResponse.fromList(assetMapper.selectTrashAssets(listFilter, offset, size));
        return SearchResult.of(total, page, size, items);
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
    }
}
