package com.sunset.cms.author.asset.category.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.asset.category.dto.request.AssetCategoryUpsertRequest;
import com.sunset.cms.author.asset.category.dto.response.AssetCategoryInternalResponse;
import com.sunset.cms.author.asset.category.mapper.AssetCategoryMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

/** 자산 분류 코드 정규화·중복, 연결 자산이 있는 분류 삭제 거부 테스트. */
class AssetCategoryServiceTest {

    private final AssetCategoryMapper mapper = mock(AssetCategoryMapper.class);
    private final AssetCategoryService service = new AssetCategoryService(mapper);

    private static Authentication adminAuth() {
        UserPrincipal principal =
                new UserPrincipal("admin", "관리자", "ROLE_SUPER_ADMIN", "SUPER_ADMIN", false);
        return new UsernamePasswordAuthenticationToken(principal, null, List.of());
    }

    private static AssetCategoryInternalResponse row(long id, long assetCount) {
        return new AssetCategoryInternalResponse(
                id, "PRODUCT_IMAGE", "제품 이미지", null, 0, true, assetCount, OffsetDateTime.now());
    }

    @Test
    void createNormalizesCodeToUpperCase() {
        when(mapper.selectCategoryByCode("PRODUCT_IMAGE")).thenReturn(null);
        when(mapper.insertCategory(any(), eq("PRODUCT_IMAGE"), eq("admin"))).thenReturn(1);

        boolean created = service.create(
                new AssetCategoryUpsertRequest(" product_image ", "제품 이미지", null, 0, true),
                adminAuth());

        assertThat(created).isTrue();
        verify(mapper).insertCategory(any(), eq("PRODUCT_IMAGE"), eq("admin"));
    }

    @Test
    void createRejectsDuplicateCode() {
        when(mapper.selectCategoryByCode("PRODUCT_IMAGE")).thenReturn(row(3L, 0L));

        assertThatThrownBy(() -> service.create(
                        new AssetCategoryUpsertRequest("PRODUCT_IMAGE", "제품 이미지", null, 0, true),
                        adminAuth()))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("이미 존재합니다");
        verify(mapper, never()).insertCategory(any(), any(), any());
    }

    @Test
    void updateRejectsCodeUsedByAnotherCategory() {
        when(mapper.selectCategoryByCode("PRODUCT_IMAGE")).thenReturn(row(9L, 0L));

        assertThatThrownBy(() -> service.update(
                        3L,
                        new AssetCategoryUpsertRequest("PRODUCT_IMAGE", "제품 이미지", null, 0, true),
                        adminAuth()))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("이미 존재합니다");
        verify(mapper, never()).updateCategory(eq(3L), any(), any(), any());
    }

    @Test
    void deleteRejectsCategoryWithLinkedAssets() {
        when(mapper.selectCategory(3L)).thenReturn(row(3L, 5L));

        assertThatThrownBy(() -> service.delete(3L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("연결된 자산이 5건");
        verify(mapper, never()).deleteCategory(3L);
    }

    @Test
    void deleteRemovesUnusedCategory() {
        when(mapper.selectCategory(3L)).thenReturn(row(3L, 0L));
        when(mapper.deleteCategory(3L)).thenReturn(1);

        assertThat(service.delete(3L)).isTrue();
    }
}
