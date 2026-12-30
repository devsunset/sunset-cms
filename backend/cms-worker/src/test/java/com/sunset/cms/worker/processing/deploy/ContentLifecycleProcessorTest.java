package com.sunset.cms.worker.processing.deploy;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.dto.response.ContentInternalResponse;
import com.sunset.cms.worker.processing.deploy.mapper.ContentDeployMapper;
import java.lang.reflect.Field;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ContentLifecycleProcessorTest {

    private ContentDeployMapper mapper;
    private ContentLifecycleProcessor processor;

    @BeforeEach
    void setUp() throws Exception {
        mapper = mock(ContentDeployMapper.class);
        processor = new ContentLifecycleProcessor(mapper, null);
        setField("maxExpiredPerRun", 50);
        setField("maxTrashPurgePerRun", 50);
        setField("trashRetentionDays", 30);
        // self는 같은 인스턴스로 연결해 건별 처리를 실제로 수행한다.
        Field self = ContentLifecycleProcessor.class.getDeclaredField("self");
        self.setAccessible(true);
        self.set(processor, processor);
    }

    private void setField(String name, int value) throws Exception {
        Field field = ContentLifecycleProcessor.class.getDeclaredField(name);
        field.setAccessible(true);
        field.setInt(processor, value);
    }

    @Test
    void expiredPublishedContentArchivedWithEvent() {
        when(mapper.selectExpiredPublishedContentIds(50)).thenReturn(List.of(5L));
        when(mapper.selectById(5L)).thenReturn(new ContentInternalResponse(5L, "제목", "hello", Map.of(),
                "PUBLISHED", "PUBLISHED", "MERGED", "author1", null, 3L, 1,
                null, null, null, null, null, null, null, null, null, null));
        when(mapper.updateArchiveExpiredContent(5L)).thenReturn(1);
        processor.archiveExpiredContents();
        verify(mapper).insertApprovalLog(eq(5L), eq(null), eq("EXPIRE"),
                eq("PUBLISHED"), eq("ARCHIVED"), eq(null), eq(null));
        verify(mapper).insert(eq("CONTENT"), eq(5L), eq("CONTENT_ARCHIVED"), anyMap());
    }

    @Test
    void trashPurgeDisabledWhenRetentionNotPositive() throws Exception {
        setField("trashRetentionDays", 0);
        processor.purgeExpiredTrash();
        verify(mapper, never()).deleteExpiredTrash(anyInt(), anyInt());
    }

    @Test
    void trashPurgeUsesConfiguredRetention() {
        when(mapper.deleteExpiredTrash(30, 50)).thenReturn(2);
        processor.purgeExpiredTrash();
        verify(mapper).deleteExpiredTrash(30, 50);
        verify(mapper, never()).updateArchiveExpiredContent(anyLong());
        verify(mapper, never()).insert(any(), any(), any(), any());
    }
}
