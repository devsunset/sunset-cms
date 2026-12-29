package com.sunset.cms.author.asset.category.service;

import com.sunset.cms.author.asset.category.dto.response.AssetCategoryResponse;

import com.sunset.cms.author.asset.category.dto.request.AssetCategoryUpsertRequest;
import com.sunset.cms.author.asset.category.dto.row.AssetCategoryRow;
import com.sunset.cms.author.asset.category.mapper.AssetCategoryMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * AssetCategoryService 클래스.
 *
 * 자산 분류 등록·수정·삭제 규칙(코드 정규화·중복, 연결 자산이 있는 분류 삭제 거부)을 통제한다.
 * 정렬은 매퍼의 화이트리스트 ORDER BY로 전체 데이터 기준 수행한다.
 */
public class AssetCategoryService {
    private final AssetCategoryMapper assetCategoryMapper;

    @Transactional(readOnly = true)
    public List<AssetCategoryResponse> list(String q, Boolean active, String sortBy, String sortDir) {
        List<AssetCategoryRow> rows = assetCategoryMapper.selectCategories(
                CommonUtil.blankToNull(q),
                active,
                CommonUtil.blankToNull(sortBy),
                CommonUtil.blankToNull(sortDir));
        return AssetCategoryResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public AssetCategoryResponse get(long id) {
        AssetCategoryRow row = assetCategoryMapper.selectCategory(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return AssetCategoryResponse.from(row);
    }

    @Transactional
    public boolean create(AssetCategoryUpsertRequest body, Authentication authentication) {
        String code = normalizeCode(body.code());
        if (assetCategoryMapper.selectCategoryByCode(code) != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일한 분류 코드가 이미 존재합니다.");
        }
        return assetCategoryMapper.insertCategory(body, code, requireUserId(authentication)) > 0;
    }

    @Transactional
    public boolean update(long id, AssetCategoryUpsertRequest body, Authentication authentication) {
        String code = normalizeCode(body.code());
        AssetCategoryRow duplicate = assetCategoryMapper.selectCategoryByCode(code);
        if (duplicate != null && duplicate.id() != id) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일한 분류 코드가 이미 존재합니다.");
        }
        if (assetCategoryMapper.updateCategory(id, body, code, requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        AssetCategoryResponse row = get(id);
        long assetCount = row.assetCount() != null ? row.assetCount() : 0L;
        if (assetCount > 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "연결된 자산이 " + assetCount + "건 있어 분류를 삭제할 수 없습니다. "
                            + "자산 상세에서 분류를 먼저 해제하거나 다른 분류로 옮겨 주세요.");
        }
        if (assetCategoryMapper.deleteCategory(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    private static String normalizeCode(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal =
                AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
