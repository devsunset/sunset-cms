package com.sunset.cms.author.content.content.mapper;

import com.sunset.cms.author.content.content.dto.response.ContentLockInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 콘텐츠 편집 잠금(cms_content_lock) 데이터 접근 계약.
 *
 * <p>획득·저장 판정은 콘텐츠 행을 먼저 잠근 뒤({@link #selectContentIdForUpdate})
 * 잠금 행을 읽는 순서로 통일해 동시 획득·강제 해제와의 경합을 막는다.</p>
 */
@Mapper
public interface ContentLockMapper {

    /** 휴지통이 아닌 콘텐츠 행을 잠그고 ID를 반환한다. 없으면 null. */
    Long selectContentIdForUpdate(@Param("contentId") Long contentId);

    /** 만료되지 않은 잠금만 반환한다. 만료 행은 잠금이 없는 것으로 본다. */
    ContentLockInternalResponse selectActiveByContentId(@Param("contentId") Long contentId);

    void insertLock(@Param("contentId") Long contentId,
                    @Param("lockedBy") String lockedBy,
                    @Param("lockTokenHash") String lockTokenHash,
                    @Param("ttlSeconds") long ttlSeconds);

    /** 만료됐거나 본인 잠금일 때만 교체한다. 교체되면 1. */
    int updateLockTakeover(@Param("contentId") Long contentId,
                           @Param("lockedBy") String lockedBy,
                           @Param("lockTokenHash") String lockTokenHash,
                           @Param("ttlSeconds") long ttlSeconds);

    /** 토큰이 맞고 만료 전일 때만 만료를 연장한다. 연장되면 1. */
    int updateHeartbeat(@Param("contentId") Long contentId,
                        @Param("lockedBy") String lockedBy,
                        @Param("lockTokenHash") String lockTokenHash,
                        @Param("ttlSeconds") long ttlSeconds);

    /** 본인 토큰으로 해제한다. 삭제되면 1. */
    int deleteByContentIdAndToken(@Param("contentId") Long contentId,
                                  @Param("lockedBy") String lockedBy,
                                  @Param("lockTokenHash") String lockTokenHash);

    /** 강제 해제(권한 검사는 컨트롤러·서비스에서 한다). 삭제되면 1. */
    int deleteByContentId(@Param("contentId") Long contentId);
}
