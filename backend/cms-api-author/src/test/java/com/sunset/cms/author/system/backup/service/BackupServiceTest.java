package com.sunset.cms.author.system.backup.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.author.content.content.service.support.ContentSlugCacheSupport;
import com.sunset.cms.author.system.backup.controller.BackupController;
import com.sunset.cms.author.system.backup.dto.request.BackupExportRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupHistoryInsertInternalRequest;
import com.sunset.cms.author.system.backup.dto.response.BackupContentInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupPlanResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupPreviewResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRestoreResponse;
import com.sunset.cms.author.system.backup.mapper.BackupMapper;
import com.sunset.cms.author.system.backup.service.BackupSnapshotService.Snapshot;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Existence;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Mode;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Plan;
import com.sunset.cms.common.exception.BusinessException;
import java.lang.reflect.Method;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.cache.CacheManager;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.prepost.PreAuthorize;
import com.sunset.cms.author.system.backup.service.support.BackupRestoreExecutor;

/** 백업 내보내기·미리보기·복원 오케스트레이션과 이력 기록 테스트. */
class BackupServiceTest {

    private BackupMapper backupMapper;
    private BackupSnapshotService snapshotService;
    private BackupRestoreExecutor restoreExecutor;
    private BackupArchiveSupport archiveSupport;
    private BackupService service;

    @BeforeEach
    void setUp() {
        backupMapper = mock(BackupMapper.class);
        snapshotService = mock(BackupSnapshotService.class);
        restoreExecutor = mock(BackupRestoreExecutor.class);
        archiveSupport = new BackupArchiveSupport();
        BackupRestorePlanner planner = new BackupRestorePlanner(archiveSupport);
        service = new BackupService(
                backupMapper, snapshotService, restoreExecutor, archiveSupport, planner,
                mock(ContentSlugCacheSupport.class), mock(CacheManager.class));
        when(snapshotService.existence()).thenReturn(new Existence(
                List.of(), List.of(), List.of(), Set.of(), Set.of(), Set.of("admin"), Set.of(1L), Set.of()));
    }

    private MockMultipartFile backupFile(boolean valid) {
        ArrayNode contents = archiveSupport.objectMapper().createArrayNode();
        ObjectNode content = contents.addObject();
        content.put("id", 5);
        content.put("title", valid ? "소개" : "");
        content.put("slug", "intro");
        content.putObject("metadata");
        content.put("serviceStatus", "UNPUBLISHED");
        content.put("version", 1);
        content.putArray("revisions");
        byte[] bytes = archiveSupport.build(
                contents, archiveSupport.objectMapper().createArrayNode(), "admin", false, false).bytes();
        return new MockMultipartFile("file", "backup.json.gz", "application/gzip", bytes);
    }

    @Test
    void exportBuildsFileAndRecordsHistory() {
        BackupContentInternalResponse content = new BackupContentInternalResponse(
                5L, "소개", "intro", Map.of(), "PUBLISHED", 1, LocalDateTime.now(),
                null, "admin", null, null, null, null, null, "admin",
                LocalDateTime.now(), "admin", LocalDateTime.now());
        when(snapshotService.snapshot(false, true))
                .thenReturn(new Snapshot(List.of(content), List.of(), List.of()));

        BackupService.ExportedBackup exported = service.export(new BackupExportRequest(null, null), "admin");

        assertThat(exported.fileName()).startsWith("sunset-cms-backup-").endsWith(".json.gz");
        assertThat(archiveSupport.parse(exported.bytes(), exported.fileName()).valid()).isTrue();
        ArgumentCaptor<BackupHistoryInsertInternalRequest> captor =
                ArgumentCaptor.forClass(BackupHistoryInsertInternalRequest.class);
        verify(backupMapper).insertHistory(captor.capture());
        assertThat(captor.getValue().action()).isEqualTo("EXPORT");
        assertThat(captor.getValue().success()).isTrue();
        assertThat(captor.getValue().contentCount()).isEqualTo(1);
    }

    @Test
    void previewDoesNotApplyAnything() {
        BackupPreviewResponse preview = service.preview(backupFile(true), "OVERWRITE", "admin");
        assertThat(preview.valid()).isTrue();
        assertThat(preview.plan().contentCreate()).isEqualTo(1);
        verify(restoreExecutor, never()).apply(any(), any(), any());
        verify(backupMapper, never()).insertHistory(any());
    }

    @Test
    void restoreInvalidFileRecordsFailureAndThrows() {
        assertThatThrownBy(() -> service.restore(backupFile(false), "OVERWRITE", "admin"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("검증에 실패");
        verify(restoreExecutor, never()).apply(any(), any(), any());
        ArgumentCaptor<BackupHistoryInsertInternalRequest> captor =
                ArgumentCaptor.forClass(BackupHistoryInsertInternalRequest.class);
        verify(backupMapper).insertHistory(captor.capture());
        assertThat(captor.getValue().action()).isEqualTo("RESTORE");
        assertThat(captor.getValue().success()).isFalse();
    }

    @Test
    void restoreSuccessRecordsHistory() {
        Plan plan = new Plan(List.of(), List.of(),
                new BackupPlanResponse(1, 0, 0, 0, 0, 0, 0, 0, 0), List.of(), List.of());
        when(restoreExecutor.apply(any(), eq(Mode.OVERWRITE), eq("admin")))
                .thenReturn(new BackupRestoreExecutor.Applied(plan, List.of("intro")));

        BackupRestoreResponse result = service.restore(backupFile(true), "OVERWRITE", "admin");

        assertThat(result.applied().contentCreate()).isEqualTo(1);
        ArgumentCaptor<BackupHistoryInsertInternalRequest> captor =
                ArgumentCaptor.forClass(BackupHistoryInsertInternalRequest.class);
        verify(backupMapper).insertHistory(captor.capture());
        assertThat(captor.getValue().success()).isTrue();
    }

    @Test
    void restoreFailureRecordsHistoryAndRethrows() {
        when(restoreExecutor.apply(any(), any(), any()))
                .thenThrow(new BusinessException(
                        com.sunset.cms.common.exception.ErrorCode.RESOURCE_CONFLICT, "충돌"));
        assertThatThrownBy(() -> service.restore(backupFile(true), "OVERWRITE", "admin"))
                .isInstanceOf(BusinessException.class);
        ArgumentCaptor<BackupHistoryInsertInternalRequest> captor =
                ArgumentCaptor.forClass(BackupHistoryInsertInternalRequest.class);
        verify(backupMapper).insertHistory(captor.capture());
        assertThat(captor.getValue().success()).isFalse();
        assertThat(captor.getValue().message()).contains("되돌렸습니다");
    }

    @Test
    void emptyOrOversizedUploadRejected() {
        MockMultipartFile empty = new MockMultipartFile("file", "x.json.gz", "application/gzip", new byte[0]);
        assertThatThrownBy(() -> service.preview(empty, null, "admin"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("선택하세요");
    }

    @Test
    void controllerPermissions() {
        Map<String, String> perms = Arrays.stream(BackupController.class.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(PreAuthorize.class))
                .collect(Collectors.toMap(Method::getName, m -> m.getAnnotation(PreAuthorize.class).value()));
        assertThat(perms)
                .containsEntry("summary", "@perm.has('SYSTEM_BACKUP','READ')")
                .containsEntry("history", "@perm.has('SYSTEM_BACKUP','READ')")
                .containsEntry("export", "@perm.has('SYSTEM_BACKUP','CREATE')")
                .containsEntry("preview", "@perm.has('SYSTEM_BACKUP','UPDATE')")
                .containsEntry("restore", "@perm.has('SYSTEM_BACKUP','UPDATE')");
    }
}
