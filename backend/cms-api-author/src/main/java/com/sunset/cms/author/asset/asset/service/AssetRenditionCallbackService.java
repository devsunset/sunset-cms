package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.dto.request.AssetRenditionUpdateInternalRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.mapper.RepositoryMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetRenditionRequestedEvent;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 렌디션 처리 콜백 반영과 재처리 요청.
 */
@Service
@RequiredArgsConstructor
public class AssetRenditionCallbackService {

    private final AssetMapper assetMapper;
    private final RepositoryMapper repositoryMapper;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * 내부 렌디션 프로세서가 완료/실패 시 호출하는 콜백. {@code technical_metadata.renditions}·{@code processor}를 갱신합니다.
     */
    @Transactional
    public AssetResponse applyRenditionCallback(long assetId, Map<String, Object> req) {
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(assetId));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }
        if (req == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "status는 PROCESSED 또는 FAILED 여야 합니다.");
        }

        Object statusObj = req.get("status");
        String status = statusObj == null ? "" : String.valueOf(statusObj).trim().toUpperCase();
        String nextState;
        if (AssetSupport.STATE_PROCESSED.equals(status)) {
            nextState = AssetSupport.STATE_PROCESSED;
        } else if (AssetSupport.STATE_FAILED.equals(status)) {
            nextState = AssetSupport.STATE_FAILED;
        } else {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "status는 PROCESSED 또는 FAILED 여야 합니다.");
        }

        List<Map<String, Object>> renditions = coerceStringKeyMapList(req.get(AssetSupport.TECH_RENDITIONS));
        List<Map<String, Object>> derivatives = coerceStringKeyMapList(req.get(AssetSupport.TECH_DERIVATIVES));
        Map<String, Object> processor = requireProcessorMap(req);

        Map<String, Object> technical = AssetSupport.copyMapOrEmpty(existing.technicalMetadata());
        if (req.containsKey(AssetSupport.TECH_RENDITIONS)) {
            technical.put(AssetSupport.TECH_RENDITIONS, renditions);
        }
        if (req.containsKey(AssetSupport.TECH_DERIVATIVES)) {
            technical.put(AssetSupport.TECH_DERIVATIVES, derivatives);
        }
        technical.put(AssetSupport.TECH_PROCESSOR, processor);
        Integer width = null;
        Integer height = null;
        if (req.get(AssetSupport.TECH_VIDEO) instanceof Map<?, ?> rawVideo) {
            Map<String, Object> video = AssetSupport.toStringKeyMap(rawVideo);
            technical.put(AssetSupport.TECH_VIDEO, video);
            width = positiveIntOrNull(video.get("width"));
            height = positiveIntOrNull(video.get("height"));
        }

        String lastModifiedBy = existing.lastModifiedBy();
        AssetResponse updated = AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                new AssetRenditionUpdateInternalRequest(assetId, technical, nextState, lastModifiedBy, width, height)));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "렌디션 상태 반영에 실패했습니다.");
        }
        return updated;
    }

    private static Integer positiveIntOrNull(Object value) {
        if (value instanceof Number number && number.intValue() > 0) {
            return number.intValue();
        }
        return null;
    }

    private static Map<String, Object> requireProcessorMap(Map<String, Object> req) {
        Object processorObj = req.get(AssetSupport.TECH_PROCESSOR);
        if (!(processorObj instanceof Map<?, ?> raw)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "processor는 객체여야 합니다.");
        }
        return AssetSupport.toStringKeyMap(raw);
    }


    private static List<Map<String, Object>> coerceStringKeyMapList(Object listObj) {
        if (!(listObj instanceof List<?> list)) {
            return List.of();
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object x : list) {
            if (x instanceof Map<?, ?> m) {
                out.add(AssetSupport.toStringKeyMap(m));
            }
        }
        return List.copyOf(out);
    }

    /** 렌디션을 다시 생성하도록 상태를 PROCESSING 으로 두고 비동기 이벤트를 발행합니다. */
    @Transactional
    public AssetResponse reprocessRenditions(long id, Authentication authentication) {
        AssetSupport.requirePrincipal(authentication);
        AssetResponse existing = AssetResponse.from(assetMapper.selectById(id));
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "자산을 찾을 수 없습니다.");
        }

        // 상태를 PROCESSING으로 되돌리고(렌디션 목록은 유지), 커밋 이후 작업 요청
        Map<String, Object> technical = AssetSupport.copyMapOrEmpty(existing.technicalMetadata());
        String lastModifiedBy = existing.lastModifiedBy();
        AssetResponse updated = AssetResponse.from(assetMapper.updateRenditionsAndReturn(
                new AssetRenditionUpdateInternalRequest(
                        id, technical, AssetSupport.STATE_PROCESSING, lastModifiedBy, null, null)));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "재처리 상태 변경에 실패했습니다.");
        }
        eventPublisher.publishEvent(new AssetRenditionRequestedEvent(
                updated.id(),
                updated.fileKey(),
                updated.mimeType(),
                AssetSupport.PRESET_PROFILE_V1
        ));
        return updated;
    }
}
