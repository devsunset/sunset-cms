package com.sunset.cms.author.content.content.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.content.dto.request.SiteNodeUpsertRequest;
import com.sunset.cms.author.content.content.dto.request.SiteNodeWriteRequest;
import com.sunset.cms.author.content.content.dto.response.SiteNodeInternalResponse;
import com.sunset.cms.author.content.content.mapper.SiteNodeMapper;
import com.sunset.cms.author.system.rbac.security.PermBean;
import com.sunset.cms.common.exception.BusinessException;
import java.time.LocalDateTime;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** 홈 루트 노드(path='', slug 없음)의 템플릿 설정(binding_params) 수정 테스트. */
class SiteNodeServiceHomeRootTest {

    private final SiteNodeMapper mapper = mock(SiteNodeMapper.class);
    private final PermBean permBean = mock(PermBean.class);
    private final SiteNodeService service = new SiteNodeService(mapper, permBean);

    private static SiteNodeInternalResponse homeRoot(Map<String, Object> params) {
        return new SiteNodeInternalResponse(
                1L, null, "홈", null, "", "LEAF_MODULE", "APP_SCREEN", "HOME_MAIN",
                params, Map.of("en", "Home"), "ACTIVE", 0, LocalDateTime.now(), LocalDateTime.now());
    }

    @Test
    void updateHomeRootWithoutSlugKeepsRootPathAndSavesBindingParams() {
        Map<String, Object> params = Map.of("sections", java.util.List.of("hero", "cta"));
        when(permBean.isSuperAdmin()).thenReturn(true);
        when(mapper.selectById(1L)).thenReturn(homeRoot(Map.of()));
        when(mapper.countByPathExcludingId("", 1L)).thenReturn(0L);
        when(mapper.updateAndReturn(any())).thenReturn(homeRoot(params));

        var response = service.update(1L, new SiteNodeUpsertRequest(
                null, "홈", "", "LEAF_MODULE", "APP_SCREEN", "HOME_MAIN",
                params, null, "ACTIVE", 0));

        assertThat(response.path()).isEqualTo("");
        assertThat(response.bindingParams()).isEqualTo(params);
        ArgumentCaptor<SiteNodeWriteRequest> captor =
                ArgumentCaptor.forClass(SiteNodeWriteRequest.class);
        verify(mapper).updateAndReturn(captor.capture());
        assertThat(captor.getValue().path()).isEqualTo("");
        assertThat(captor.getValue().slugSegment()).isNull();
        assertThat(captor.getValue().bindingParams()).isEqualTo(params);
        assertThat(captor.getValue().nameI18n()).containsEntry("en", "Home");
    }

    @Test
    void updateNonRootWithoutSlugStillRejected() {
        SiteNodeInternalResponse menu = new SiteNodeInternalResponse(
                2L, 1L, "소개", "menu1", "menu1", "LEAF_MODULE", "APP_SCREEN", "MENU1",
                Map.of(), Map.of("en", "About"), "ACTIVE", 1, LocalDateTime.now(), LocalDateTime.now());
        when(mapper.selectById(2L)).thenReturn(menu);
        when(mapper.selectById(1L)).thenReturn(homeRoot(Map.of()));

        assertThatThrownBy(() -> service.update(2L, new SiteNodeUpsertRequest(
                        1L, "소개", "", "LEAF_MODULE", "APP_SCREEN", "MENU1",
                        Map.of(), null, "ACTIVE", 1)))
                .isInstanceOf(BusinessException.class);
    }
}
