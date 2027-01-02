package com.sunset.cms.author.content.content.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.content.controller.ContentLockController;
import com.sunset.cms.author.content.content.dto.response.ContentLockInternalResponse;
import com.sunset.cms.author.content.content.dto.response.ContentLockResponse;
import com.sunset.cms.author.content.content.mapper.ContentLockMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.lang.reflect.Method;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

/** 콘텐츠 편집 잠금 획득·하트비트·해제·저장 충돌 차단 단위 테스트. */
class ContentLockServiceTest {

    private ContentLockMapper lockMapper;
    private ContentLockService service;

    @BeforeEach
    void setUp() {
        lockMapper = mock(ContentLockMapper.class);
        service = new ContentLockService(lockMapper);
        when(lockMapper.selectContentIdForUpdate(5L)).thenReturn(5L);
    }

    private ContentLockInternalResponse lock(String holder, String tokenHash) {
        LocalDateTime now = LocalDateTime.now();
        return new ContentLockInternalResponse(
                5L, holder, holder + "님", tokenHash, now, now, now.plusSeconds(90));
    }

    @Test
    void acquireInsertsWhenNoLockExists() {
        when(lockMapper.selectActiveByContentId(5L))
                .thenReturn(null, lock("author1", "hash"));
        when(lockMapper.updateLockTakeover(eq(5L), eq("author1"), anyString(), anyLong()))
                .thenReturn(0);

        ContentLockResponse result = service.acquire(5L, "author1");

        assertThat(result.locked()).isTrue();
        assertThat(result.ownedByMe()).isTrue();
        assertThat(result.lockToken()).isNotBlank();
        verify(lockMapper).insertLock(eq(5L), eq("author1"), anyString(), eq(90L));
    }

    @Test
    void acquireReturnsHolderWhenLockedByOther() {
        when(lockMapper.selectActiveByContentId(5L)).thenReturn(lock("editor1", "hash"));

        ContentLockResponse result = service.acquire(5L, "author1");

        assertThat(result.locked()).isTrue();
        assertThat(result.ownedByMe()).isFalse();
        assertThat(result.holderUserId()).isEqualTo("editor1");
        assertThat(result.lockToken()).isNull();
        verify(lockMapper, never()).insertLock(anyLong(), anyString(), anyString(), anyLong());
        verify(lockMapper, never()).updateLockTakeover(anyLong(), anyString(), anyString(), anyLong());
    }

    @Test
    void acquireRotatesTokenForSameUser() {
        when(lockMapper.selectActiveByContentId(5L))
                .thenReturn(lock("author1", "old"), lock("author1", "new"));

        ContentLockResponse result = service.acquire(5L, "author1");

        assertThat(result.ownedByMe()).isTrue();
        assertThat(result.lockToken()).isNotBlank();
        verify(lockMapper).updateLockTakeover(eq(5L), eq("author1"), anyString(), eq(90L));
    }

    @Test
    void acquireMissingContentThrows() {
        when(lockMapper.selectContentIdForUpdate(9L)).thenReturn(null);
        assertThatThrownBy(() -> service.acquire(9L, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.CONTENT_NOT_FOUND);
    }

    @Test
    void heartbeatExtendsOnlyWithMatchingToken() {
        String token = "token-1";
        when(lockMapper.updateHeartbeat(5L, "author1", ContentLockService.hashToken(token), 90L))
                .thenReturn(1);
        when(lockMapper.selectActiveByContentId(5L))
                .thenReturn(lock("author1", ContentLockService.hashToken(token)));

        ContentLockResponse result = service.heartbeat(5L, "author1", token);

        assertThat(result.ownedByMe()).isTrue();
        assertThat(result.lockToken()).isEqualTo(token);
    }

    @Test
    void heartbeatWithStaleTokenReportsOtherHolder() {
        when(lockMapper.updateHeartbeat(eq(5L), eq("author1"), anyString(), eq(90L))).thenReturn(0);
        when(lockMapper.selectActiveByContentId(5L)).thenReturn(lock("editor1", "hash"));

        ContentLockResponse result = service.heartbeat(5L, "author1", "stale");

        assertThat(result.ownedByMe()).isFalse();
        assertThat(result.holderUserId()).isEqualTo("editor1");
        assertThat(result.lockToken()).isNull();
    }

    @Test
    void releaseIsIdempotent() {
        when(lockMapper.selectActiveByContentId(5L)).thenReturn(null);
        ContentLockResponse result = service.release(5L, "author1", "token");
        assertThat(result.locked()).isFalse();
        verify(lockMapper).deleteByContentIdAndToken(
                5L, "author1", ContentLockService.hashToken("token"));
    }

    @Test
    void forceReleaseDeletesLock() {
        ContentLockResponse result = service.forceRelease(5L, "editor1");
        assertThat(result.locked()).isFalse();
        verify(lockMapper).deleteByContentId(5L);
    }

    @Test
    void saveAllowedWithoutLock() {
        when(lockMapper.selectActiveByContentId(5L)).thenReturn(null);
        assertThatCode(() -> service.assertSaveAllowed(5L, "author1", null))
                .doesNotThrowAnyException();
    }

    @Test
    void saveBlockedWhenLockedByOther() {
        when(lockMapper.selectActiveByContentId(5L)).thenReturn(lock("editor1", "hash"));
        assertThatThrownBy(() -> service.assertSaveAllowed(5L, "author1", "token"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("editor1님")
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.CONTENT_LOCKED);
    }

    @Test
    void saveBlockedWhenOwnLockTokenMismatches() {
        when(lockMapper.selectActiveByContentId(5L))
                .thenReturn(lock("author1", ContentLockService.hashToken("other-window")));
        assertThatThrownBy(() -> service.assertSaveAllowed(5L, "author1", "this-window"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.CONTENT_LOCKED);
        assertThatThrownBy(() -> service.assertSaveAllowed(5L, "author1", null))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void saveAllowedWithOwnToken() {
        when(lockMapper.selectActiveByContentId(5L))
                .thenReturn(lock("author1", ContentLockService.hashToken("token")));
        assertThatCode(() -> service.assertSaveAllowed(5L, "author1", "token"))
                .doesNotThrowAnyException();
    }

    @Test
    void transitionAllowedForOwnLockButNotOther() {
        when(lockMapper.selectActiveByContentId(5L)).thenReturn(lock("author1", "hash"));
        assertThatCode(() -> service.assertNotLockedByOther(5L, "author1"))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> service.assertNotLockedByOther(5L, "editor1"))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void controllerPermissions() {
        Map<String, String> perms = Arrays.stream(ContentLockController.class.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(PreAuthorize.class))
                .collect(Collectors.toMap(Method::getName, m -> m.getAnnotation(PreAuthorize.class).value()));
        assertThat(perms)
                .containsEntry("status", "@perm.has('CONTENT','READ')")
                .containsEntry("acquire", "@perm.has('CONTENT','UPDATE')")
                .containsEntry("heartbeat", "@perm.has('CONTENT','UPDATE')")
                .containsEntry("release", "@perm.has('CONTENT','UPDATE')")
                .containsEntry("forceRelease", "@perm.has('CONTENT_LOCK','UPDATE')");
    }
}
