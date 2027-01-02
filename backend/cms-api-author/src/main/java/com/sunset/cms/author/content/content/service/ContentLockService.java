package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.response.ContentLockInternalResponse;
import com.sunset.cms.author.content.content.dto.response.ContentLockResponse;
import com.sunset.cms.author.content.content.mapper.ContentLockMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 콘텐츠 편집 잠금.
 *
 * <p>편집 화면에 들어오면 잠금을 획득하고 하트비트로 만료를 연장한다. 다른 사용자가
 * 보유 중이면 보유자 정보를 돌려줘 화면이 읽기 전용 배너를 띄울 수 있게 하고,
 * 저장 경로는 {@link #assertSaveAllowed}로 실제 충돌을 막는다. 같은 사용자의 다른
 * 창이 새로 획득하면 토큰이 교체되어 이전 창의 하트비트·저장이 거부된다.</p>
 *
 * <p>획득·판정은 콘텐츠 행 잠금(FOR UPDATE)으로 직렬화한다. 만료된 잠금은
 * 없는 것으로 보고 다음 획득자가 가져간다.</p>
 */
@Service
public class ContentLockService {

    static final long DEFAULT_TTL_SECONDS = 90L;
    static final long MIN_TTL_SECONDS = 30L;
    static final long MAX_TTL_SECONDS = 3600L;

    private final ContentLockMapper lockMapper;
    private final long ttlSeconds;

    @Autowired
    public ContentLockService(
            ContentLockMapper lockMapper,
            @Value("${cms.content.lock-ttl-seconds:90}") long ttlSeconds) {
        this.lockMapper = lockMapper;
        this.ttlSeconds = Math.min(MAX_TTL_SECONDS, Math.max(MIN_TTL_SECONDS, ttlSeconds));
    }

    public ContentLockService(ContentLockMapper lockMapper) {
        this(lockMapper, DEFAULT_TTL_SECONDS);
    }

    /** 현재 잠금 상태. 만료된 잠금은 없는 것으로 본다. */
    @Transactional(readOnly = true)
    public ContentLockResponse status(Long contentId, String actorUserId) {
        ContentLockInternalResponse lock = lockMapper.selectActiveByContentId(contentId);
        if (lock == null) {
            return ContentLockResponse.unlocked(contentId);
        }
        return toResponse(lock, actorUserId, null);
    }

    /**
     * 잠금 획득을 시도한다. 본인 잠금이면 토큰을 교체해 이 창이 소유권을 가져가고,
     * 다른 사용자 잠금이면 보유자 정보만 반환한다(오류가 아니다).
     */
    @Transactional
    public ContentLockResponse acquire(Long contentId, String actorUserId) {
        requireContent(contentId);
        ContentLockInternalResponse current = lockMapper.selectActiveByContentId(contentId);
        if (current != null && !current.lockedBy().equals(actorUserId)) {
            return toResponse(current, actorUserId, null);
        }
        String token = UUID.randomUUID().toString();
        String tokenHash = hashToken(token);
        if (current == null) {
            // 만료 행이 남아 있으면 교체하고, 행 자체가 없으면 새로 넣는다.
            int replaced = lockMapper.updateLockTakeover(contentId, actorUserId, tokenHash, ttlSeconds);
            if (replaced == 0) {
                lockMapper.insertLock(contentId, actorUserId, tokenHash, ttlSeconds);
            }
        } else {
            lockMapper.updateLockTakeover(contentId, actorUserId, tokenHash, ttlSeconds);
        }
        ContentLockInternalResponse acquired = lockMapper.selectActiveByContentId(contentId);
        if (acquired == null || !acquired.lockedBy().equals(actorUserId)) {
            // 콘텐츠 행 잠금으로 직렬화되므로 정상 경로에서는 일어나지 않는다.
            throw new BusinessException(ErrorCode.CONTENT_LOCKED);
        }
        return toResponse(acquired, actorUserId, token);
    }

    /** 하트비트. 토큰이 맞지 않거나 이미 만료·해제됐으면 현재 상태를 반환한다. */
    @Transactional
    public ContentLockResponse heartbeat(Long contentId, String actorUserId, String lockToken) {
        if (lockToken == null || lockToken.isBlank()) {
            return status(contentId, actorUserId);
        }
        int updated = lockMapper.updateHeartbeat(contentId, actorUserId, hashToken(lockToken), ttlSeconds);
        ContentLockInternalResponse current = lockMapper.selectActiveByContentId(contentId);
        if (current == null) {
            return ContentLockResponse.unlocked(contentId);
        }
        boolean mine = updated > 0 && current.lockedBy().equals(actorUserId);
        return toResponse(current, actorUserId, mine ? lockToken : null);
    }

    /** 본인 잠금 해제. 이미 없거나 토큰이 다르면 현재 상태를 그대로 반환한다(멱등). */
    @Transactional
    public ContentLockResponse release(Long contentId, String actorUserId, String lockToken) {
        if (lockToken != null && !lockToken.isBlank()) {
            lockMapper.deleteByContentIdAndToken(contentId, actorUserId, hashToken(lockToken));
        }
        return status(contentId, actorUserId);
    }

    /** 강제 해제. 권한(CONTENT_LOCK:UPDATE)은 컨트롤러에서 검사한다. */
    @Transactional
    public ContentLockResponse forceRelease(Long contentId, String actorUserId) {
        requireContent(contentId);
        lockMapper.deleteByContentId(contentId);
        return ContentLockResponse.unlocked(contentId);
    }

    /**
     * 저장 허용 판정. 잠금이 없으면 허용하고(잠금을 쓰지 않는 API 클라이언트 호환),
     * 다른 사용자 잠금이면 거부하며, 본인 잠금이면 토큰 일치를 요구한다.
     * 콘텐츠 행을 잠근 채 판정하므로 판정 뒤 저장까지 강제 해제·신규 획득과 겹치지 않는다.
     */
    @Transactional
    public void assertSaveAllowed(Long contentId, String actorUserId, String lockToken) {
        lockMapper.selectContentIdForUpdate(contentId);
        ContentLockInternalResponse lock = lockMapper.selectActiveByContentId(contentId);
        if (lock == null) {
            return;
        }
        if (!lock.lockedBy().equals(actorUserId)) {
            throw lockedException(lock);
        }
        if (lockToken == null || lockToken.isBlank()
                || !MessageDigest.isEqual(
                        lock.lockTokenHash().getBytes(StandardCharsets.UTF_8),
                        hashToken(lockToken).getBytes(StandardCharsets.UTF_8))) {
            throw new BusinessException(ErrorCode.CONTENT_LOCKED,
                    "다른 창에서 같은 콘텐츠를 편집 중입니다. 이 창에서 잠금을 다시 획득한 뒤 저장하세요.");
        }
    }

    /**
     * 발행·휴지통 이동처럼 편집 화면 밖에서도 일어나는 전이의 판정.
     * 본인 잠금은 허용하고 다른 사용자 잠금만 거부한다.
     */
    @Transactional
    public void assertNotLockedByOther(Long contentId, String actorUserId) {
        lockMapper.selectContentIdForUpdate(contentId);
        ContentLockInternalResponse lock = lockMapper.selectActiveByContentId(contentId);
        if (lock != null && !lock.lockedBy().equals(actorUserId)) {
            throw lockedException(lock);
        }
    }

    private void requireContent(Long contentId) {
        if (lockMapper.selectContentIdForUpdate(contentId) == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
    }

    private BusinessException lockedException(ContentLockInternalResponse lock) {
        String holder = lock.holderUsername() != null && !lock.holderUsername().isBlank()
                ? lock.holderUsername() : lock.lockedBy();
        return new BusinessException(ErrorCode.CONTENT_LOCKED,
                holder + "님이 편집 중입니다. 잠금이 해제된 뒤 다시 시도하세요.");
    }

    private ContentLockResponse toResponse(
            ContentLockInternalResponse lock, String actorUserId, String lockToken) {
        boolean ownedByMe = lock.lockedBy().equals(actorUserId);
        return new ContentLockResponse(
                lock.contentId(),
                true,
                ownedByMe,
                lock.lockedBy(),
                lock.holderUsername(),
                lock.acquiredAt(),
                lock.heartbeatAt(),
                lock.expiresAt(),
                ownedByMe ? lockToken : null);
    }

    static String hashToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }
}
