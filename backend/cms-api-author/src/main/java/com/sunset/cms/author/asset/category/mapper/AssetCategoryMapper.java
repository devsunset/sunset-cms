package com.sunset.cms.author.asset.category.mapper;

import com.sunset.cms.author.asset.category.dto.request.AssetCategoryUpsertRequest;
import com.sunset.cms.author.asset.category.dto.response.AssetCategoryInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * AssetCategoryMapper 인터페이스.
 *
 * 자산 분류(cms_asset_category) CRUD와 연결 자산 수 집계를 정의한다.
 */
@Mapper
public interface AssetCategoryMapper {
    List<AssetCategoryInternalResponse> selectCategories(
            @Param("q") String q,
            @Param("active") Boolean active,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    AssetCategoryInternalResponse selectCategory(@Param("id") long id);

    AssetCategoryInternalResponse selectCategoryByCode(@Param("code") String code);

    int insertCategory(
            @Param("body") AssetCategoryUpsertRequest body,
            @Param("code") String code,
            @Param("userId") String userId);

    int updateCategory(
            @Param("id") long id,
            @Param("body") AssetCategoryUpsertRequest body,
            @Param("code") String code,
            @Param("userId") String userId);

    int deleteCategory(@Param("id") long id);
}
