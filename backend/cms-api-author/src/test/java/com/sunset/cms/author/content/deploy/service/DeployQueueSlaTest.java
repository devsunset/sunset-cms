package com.sunset.cms.author.content.deploy.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.deploy.dto.request.DeployQueueListInternalRequest;
import com.sunset.cms.author.content.deploy.dto.response.DeployListInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployListResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSlaCountInternalResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployQueueSummaryResponse;
import com.sunset.cms.author.content.deploy.dto.response.DeployStatusCountInternalResponse;
import com.sunset.cms.author.content.deploy.mapper.DeployMapper;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import java.lang.reflect.Field;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 결재 큐 SLA 기한·상태 표시와 요약 집계 테스트. */
class DeployQueueSlaTest {

    private DeployMapper deployMapper;
    private DeployQueueQueryService service;

    @BeforeEach
    void setUp() throws Exception {
        deployMapper = mock(DeployMapper.class);
        service = new DeployQueueQueryService(deployMapper);
        setField("slaHoursNormal", 48);
        setField("slaHoursUrgent", 8);
        setField("dueSoonHours", 4);
    }

    private void setField(String name, int value) throws Exception {
        Field field = DeployQueueQueryService.class.getDeclaredField(name);
        field.setAccessible(true);
        field.setInt(service, value);
    }

    private static DeployListInternalResponse row(
            String status, String priority, OffsetDateTime stageStartedAt) {
        return new DeployListInternalResponse(
                10L, "DEPLOY", priority, status, "req1", "req1", "요청자",
                stageStartedAt, null, 1L, 1, "발행 건", "결재자", 1L, stageStartedAt);
    }

    private static DeployQueueListInternalRequest query() {
        return new DeployQueueListInternalRequest(
                0, 20, null, null, null, null, null, null, null, null, null, null, null, null, null);
    }

    @Test
    void overduePendingRowShowsDueAtAndOverdueStatus() {
        OffsetDateTime started = OffsetDateTime.now().minusHours(50);
        when(deployMapper.selectQueueList(any(), any())).thenReturn(List.of(row("IN_REVIEW", "NORMAL", started)));
        when(deployMapper.countQueueList(any())).thenReturn(1L);

        SearchResultResponse<DeployListResponse> result = service.searchQueue(query());

        DeployListResponse item = result.items().get(0);
        assertThat(item.slaStatus()).isEqualTo("OVERDUE");
        assertThat(item.approvalDueAt()).isEqualTo(started.plusHours(48));
    }

    @Test
    void dueSoonAndCompletedRows() {
        OffsetDateTime started = OffsetDateTime.now().minusHours(45);
        when(deployMapper.selectQueueList(any(), any())).thenReturn(List.of(
                row("SUBMITTED", "NORMAL", started),
                row("DONE", "NORMAL", OffsetDateTime.now().minusHours(100))));
        when(deployMapper.countQueueList(any())).thenReturn(2L);

        SearchResultResponse<DeployListResponse> result = service.searchQueue(query());

        assertThat(result.items().get(0).slaStatus()).isEqualTo("DUE_SOON");
        assertThat(result.items().get(1).slaStatus()).isEqualTo("NONE");
        assertThat(result.items().get(1).approvalDueAt()).isNull();
    }

    @Test
    void summaryIncludesSlaCounts() {
        when(deployMapper.selectQueueStatusCounts(any())).thenReturn(List.of(
                new DeployStatusCountInternalResponse("IN_REVIEW", 3L)));
        when(deployMapper.selectQueueSlaCounts(any(), eq(48), eq(8), eq(4)))
                .thenReturn(new DeployQueueSlaCountInternalResponse(2L, 1L));

        DeployQueueSummaryResponse summary = service.summarizeQueue(query());

        assertThat(summary.total()).isEqualTo(3L);
        assertThat(summary.slaOverdueCount()).isEqualTo(2L);
        assertThat(summary.slaDueSoonCount()).isEqualTo(1L);
    }
}
