package com.sunset.cms.author.site.geo.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.site.geo.ai.GeoAiProvider;
import com.sunset.cms.author.site.geo.dto.request.AiGenerateRequest;
import com.sunset.cms.author.site.geo.dto.response.AiGenerateResponse;
import com.sunset.cms.author.site.geo.dto.response.AiGenerationResponse;
import com.sunset.cms.author.site.geo.dto.response.AiStatusResponse;
import com.sunset.cms.author.site.geo.dto.response.AiGenerationInternalResponse;
import com.sunset.cms.author.site.geo.dto.response.GeoContentInternalResponse;
import com.sunset.cms.author.site.geo.exception.GeoApiException;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * AI 글쓰기 보조 서비스.
 *
 * <p>안전 규칙: 제공자 미설정 시 가짜 생성을 만들지 않고 GEO-AI-001로
 * 거부한다. 생성물은 PENDING_APPROVAL로만 저장되고, 승인 전에는 콘텐츠에
 * 반영하지 않는다. 승인 반영 위치는 작업본(활성 리비전의 편집 가능 상태)
 * 우선이며, 발행 중 콘텐츠의 마스터를 직접 고치지 않는다. 감사 로그는
 * 컨트롤러 감사 Aspect(cms.audit.enabled)가 요청 단위로 남긴다.</p>
 *
 * <p>승인 반영 필드: SUMMARY→page.geo.aiSummary, TITLE→page.seo.title,
 * FAQ→page.geo.faqSchema, DRAFT→page.aiDraft(폼 저장 시 보존되는 위치).
 * 본문 블록은 직접 교체하지 않는다. 초안은 편집자가 확인 후 본문에 옮긴다.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GeoAiService {

    /** AI 반영을 허용하는 리비전 워크플로 상태(편집 가능 상태만). */
    private static final Set<String> EDITABLE_WORKFLOW =
            Set.of("DRAFT", "EDITING_IN_PROGRESS", "REJECTED");

    private final GeoMapper geoMapper;
    private final GeoAiProvider aiProvider;
    private final SelfApprovalGuard selfApprovalGuard;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional(readOnly = true)
    public AiStatusResponse status() {
        return new AiStatusResponse(
                aiProvider.isConfigured(),
                aiProvider.providerName(),
                aiProvider.modelName(),
                aiProvider.monthlyTokenLimit(),
                geoMapper.sumAiTokensThisMonth());
    }

    /**
     * 생성. 외부 호출이 있어 트랜잭션을 걸지 않는다(실패 이력도 남아야 함).
     * 토큰 한도는 호출 전에 검사하고, 실제 사용량은 호출 후 기록한다.
     */
    public AiGenerateResponse generate(AiGenerateRequest request, String actor) {
        if ((request.prompt() == null || request.prompt().isBlank())
                && (request.sourceText() == null || request.sourceText().isBlank())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "prompt와 sourceText 중 하나는 필수입니다.");
        }
        if (request.contentId() != null && geoMapper.countContent(request.contentId()) == 0) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND,
                    "콘텐츠를 찾을 수 없습니다: " + request.contentId());
        }
        if (!aiProvider.isConfigured()) {
            throw GeoApiException.aiNotConfigured();
        }
        long used = geoMapper.sumAiTokensThisMonth();
        long limit = aiProvider.monthlyTokenLimit();
        if (used >= limit) {
            throw GeoApiException.aiTokenLimitExceeded(used, limit);
        }
        try {
            GeoAiProvider.GenerationResult result =
                    aiProvider.generate(request.task(), request.prompt(), request.sourceText());
            Map<String, Object> idHolder = new HashMap<>();
            geoMapper.insertAiGeneration(
                    request.contentId(), request.task(), "PENDING_APPROVAL",
                    request.prompt(), request.sourceText(), result.output(),
                    aiProvider.providerName(), aiProvider.modelName(), result.tokensUsed(),
                    actor, null, idHolder);
            long generationId = idOf(idHolder);
            log.info("GEO AI generation created: id={}, task={}, tokens={}",
                    generationId, request.task(), result.tokensUsed());
            return new AiGenerateResponse(
                    generationId, "PENDING_APPROVAL", result.output(), result.tokensUsed());
        } catch (GeoApiException e) {
            Map<String, Object> idHolder = new HashMap<>();
            geoMapper.insertAiGeneration(
                    request.contentId(), request.task(), "FAILED",
                    request.prompt(), request.sourceText(), null,
                    aiProvider.providerName(), aiProvider.modelName(), 0,
                    actor, e.getCode(), idHolder);
            throw e;
        }
    }

    @Transactional(readOnly = true)
    public List<AiGenerationResponse> listGenerations(Long contentId, int limit) {
        int safeLimit = GeoContentService.clamp(limit, 1, 200, 50);
        return geoMapper.selectAiGenerations(contentId, safeLimit).stream()
                .map(GeoAiService::toResponse)
                .toList();
    }

    /**
     * 승인 후 콘텐츠 메타데이터에 반영한다. 반영 위치가 안전하지 않으면
     * (발행 중 + 편집 가능 리비전 없음) GEO-AI-004로 거부하고 생성물은
     * 승인 대기 상태를 유지한다.
     */
    @Transactional
    public AiGenerationResponse approve(long generationId, String actor) {
        AiGenerationInternalResponse generation = requireGeneration(generationId);
        if (!"PENDING_APPROVAL".equals(generation.status())) {
            throw GeoApiException.aiNotPending(generation.status());
        }
        // 직무 분리: 생성 요청자 본인은 생성물을 승인할 수 없다(기본 ON).
        selfApprovalGuard.assertNotSelfApproval(generation.requestedBy(), actor);
        String appliedTo = "NONE";
        String appliedField = null;
        if (generation.contentId() != null) {
            Applied applied = applyToContent(generation, actor);
            appliedTo = applied.appliedTo();
            appliedField = applied.appliedField();
        }
        int updated = geoMapper.updateAiGenerationDecision(
                generationId, "APPROVED", actor, appliedTo, appliedField);
        if (updated == 0) {
            throw GeoApiException.aiNotPending("CHANGED");
        }
        log.info("GEO AI generation approved: id={}, appliedTo={}, field={}",
                generationId, appliedTo, appliedField);
        return toResponse(requireGeneration(generationId));
    }

    @Transactional
    public AiGenerationResponse reject(long generationId, String actor) {
        AiGenerationInternalResponse generation = requireGeneration(generationId);
        if (!"PENDING_APPROVAL".equals(generation.status())) {
            throw GeoApiException.aiNotPending(generation.status());
        }
        int updated = geoMapper.updateAiGenerationDecision(
                generationId, "REJECTED", actor, null, null);
        if (updated == 0) {
            throw GeoApiException.aiNotPending("CHANGED");
        }
        return toResponse(requireGeneration(generationId));
    }

    private record Applied(String appliedTo, String appliedField) {
    }

    private Applied applyToContent(AiGenerationInternalResponse generation, String actor) {
        GeoContentInternalResponse row = geoMapper.selectContentSnapshot(generation.contentId());
        if (row == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND,
                    "콘텐츠를 찾을 수 없습니다: " + generation.contentId());
        }
        boolean useRevision = row.revisionId() != null
                && EDITABLE_WORKFLOW.contains(row.workflowStatus());
        if (!useRevision && "PUBLISHED".equals(row.serviceStatus())) {
            throw GeoApiException.aiApplyBlocked(
                    "발행 중 콘텐츠에는 AI 생성물을 직접 반영할 수 없습니다. "
                            + "편집 가능한 작업 리비전을 만든 뒤 승인하세요.");
        }
        Map<String, Object> source = useRevision ? row.revisionMetadata() : row.masterMetadata();
        Map<String, Object> metadata = deepCopy(source);
        String appliedField = applyOutput(metadata, generation, actor);
        if (useRevision) {
            geoMapper.updateRevisionMetadata(row.revisionId(), metadata, actor);
            return new Applied("REVISION", appliedField);
        }
        geoMapper.updateMasterMetadata(row.contentId(), metadata, actor);
        return new Applied("MASTER", appliedField);
    }

    /** task별 반영 필드에 출력물을 쓴다. 반환값은 반영 경로 문자열. */
    String applyOutput(Map<String, Object> metadata, AiGenerationInternalResponse generation, String actor) {
        Map<String, Object> page = childMap(metadata, "page");
        String output = generation.output() == null ? "" : generation.output().trim();
        switch (generation.task()) {
            case "SUMMARY" -> {
                childMap(page, "geo").put("aiSummary", output);
                return "page.geo.aiSummary";
            }
            case "TITLE" -> {
                String title = output.lines().findFirst().orElse("")
                        .replaceAll("^[\"'“”]+|[\"'“”]+$", "").trim();
                if (title.length() > 255) {
                    title = title.substring(0, 255);
                }
                childMap(page, "seo").put("title", title);
                return "page.seo.title";
            }
            case "FAQ" -> {
                List<Map<String, Object>> faq = parseFaqOutput(output);
                childMap(page, "geo").put("faqSchema", faq);
                return "page.geo.faqSchema";
            }
            case "DRAFT" -> {
                Map<String, Object> draft = new LinkedHashMap<>();
                draft.put("text", output);
                draft.put("generationId", generation.id());
                draft.put("approvedBy", actor);
                draft.put("approvedAt", OffsetDateTime.now().toString());
                page.put("aiDraft", draft);
                return "page.aiDraft";
            }
            default -> throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "지원하지 않는 AI task입니다: " + generation.task());
        }
    }

    /**
     * FAQ 출력 해석: JSON 배열 우선, 실패 시 "Q: ... / A: ..." 줄 패턴.
     * 둘 다 실패하면 반영하지 않고 GEO-AI-006을 던진다.
     */
    List<Map<String, Object>> parseFaqOutput(String output) {
        String json = extractJsonArray(output);
        if (json != null) {
            try {
                List<Map<String, Object>> parsed = objectMapper.readValue(
                        json, new TypeReference<List<Map<String, Object>>>() {
                        });
                List<Map<String, Object>> faq = new ArrayList<>();
                for (Map<String, Object> item : parsed) {
                    String q = str(item.get("question"));
                    String a = str(item.get("answer"));
                    if (!q.isBlank() && !a.isBlank()) {
                        faq.add(Map.of("question", q, "answer", a));
                    }
                }
                if (!faq.isEmpty()) {
                    return faq;
                }
            } catch (IOException ignored) {
                // 줄 패턴으로 폴백
            }
        }
        List<Map<String, Object>> faq = new ArrayList<>();
        String question = null;
        for (String line : output.split("\\R")) {
            String trimmed = line.trim();
            if (trimmed.matches("(?i)^(Q|질문)\\s*[:.)].*")) {
                question = trimmed.replaceFirst("(?i)^(Q|질문)\\s*[:.)]\\s*", "").trim();
            } else if (trimmed.matches("(?i)^(A|답변)\\s*[:.)].*") && question != null) {
                String answer = trimmed.replaceFirst("(?i)^(A|답변)\\s*[:.)]\\s*", "").trim();
                if (!question.isBlank() && !answer.isBlank()) {
                    faq.add(Map.of("question", question, "answer", answer));
                }
                question = null;
            }
        }
        if (faq.isEmpty()) {
            throw GeoApiException.aiFaqUnparsable();
        }
        return faq;
    }

    private static String extractJsonArray(String output) {
        int start = output.indexOf('[');
        int end = output.lastIndexOf(']');
        return start >= 0 && end > start ? output.substring(start, end + 1) : null;
    }

    private AiGenerationInternalResponse requireGeneration(long generationId) {
        AiGenerationInternalResponse row = geoMapper.selectAiGeneration(generationId);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "AI 생성 이력을 찾을 수 없습니다: " + generationId);
        }
        return row;
    }

    private Map<String, Object> deepCopy(Map<String, Object> source) {
        if (source == null || source.isEmpty()) {
            return new LinkedHashMap<>();
        }
        return objectMapper.convertValue(
                source, new TypeReference<Map<String, Object>>() {
                });
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> childMap(Map<String, Object> parent, String key) {
        Object child = parent.get(key);
        if (child instanceof Map<?, ?> map) {
            Map<String, Object> mutable = new LinkedHashMap<>((Map<String, Object>) map);
            parent.put(key, mutable);
            return mutable;
        }
        Map<String, Object> created = new LinkedHashMap<>();
        parent.put(key, created);
        return created;
    }

    private static long idOf(Map<String, Object> idHolder) {
        Object id = idHolder.get("id");
        if (id instanceof Number n) {
            return n.longValue();
        }
        throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성된 ID를 확인할 수 없습니다.");
    }

    private static String str(Object value) {
        return value instanceof String s ? s.trim() : "";
    }

    private static AiGenerationResponse toResponse(AiGenerationInternalResponse r) {
        return new AiGenerationResponse(
                r.id(), r.contentId(), r.task(), r.status(), r.output(), r.tokensUsed(),
                r.provider(), r.model(), r.requestedBy(), r.approvedBy(), r.approvedAt(),
                r.appliedTo(), r.appliedField(), r.createdAt(), r.updatedAt());
    }
}
