package com.sunset.cms.author.site.embed.service;

import com.sunset.cms.author.site.embed.dto.request.EmbedUpsertRequest;
import com.sunset.cms.author.site.embed.dto.request.EmbedWriteInternalRequest;
import com.sunset.cms.author.site.embed.dto.response.EmbedInternalResponse;
import com.sunset.cms.author.site.embed.dto.response.EmbedResponse;
import com.sunset.cms.author.site.embed.mapper.EmbedMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.infra.embed.service.support.EmbedDomainSupport;
import com.sunset.cms.infra.security.UserPrincipal;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 외부 임베드 관리. 발행 콘텐츠만 연결할 수 있고, 허용 도메인을 제한한
 * 코드 조각과 헤드리스 JSON 주소를 함께 제공한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class EmbedAdminService {

    private static final Set<String> THEMES = Set.of("AUTO", "LIGHT", "DARK");

    private final EmbedMapper embedMapper;
    private final EmbedDomainSupport embedDomainSupport;
    private final SecureRandom secureRandom = new SecureRandom();

    /** 외부 사이트에서 접근 가능한 publish API 공개 주소. 코드 조각의 스크립트 주소에 쓴다. */
    @Value("${cms.embed.public-base-url:${CMS_EMBED_PUBLIC_BASE_URL:http://localhost:8082}}")
    private String publicBaseUrl;

    public List<EmbedResponse> listEmbeds() {
        List<EmbedInternalResponse> rows = embedMapper.selectEmbeds();
        if (rows == null) {
            return List.of();
        }
        return rows.stream().map(this::toResponse).toList();
    }

    @Transactional
    public EmbedResponse createEmbed(EmbedUpsertRequest request, UserPrincipal principal) {
        EmbedWriteInternalRequest params = toWriteParams(null, request, principal);
        Long id = embedMapper.insertEmbed(new EmbedWriteInternalRequest(
                null, params.name(), params.contentSlug(), generateEmbedKey(),
                params.allowedDomains(), params.theme(), params.maxWidthPx(),
                params.showTitle(), params.enabled(), params.actorUserId()));
        log.info("[EMBED] 임베드 등록 id={} slug={} by={}", id, params.contentSlug(), params.actorUserId());
        return toResponse(requireEmbed(id));
    }

    @Transactional
    public EmbedResponse updateEmbed(long id, EmbedUpsertRequest request, UserPrincipal principal) {
        requireEmbed(id);
        int updated = embedMapper.updateEmbed(toWriteParams(id, request, principal));
        if (updated == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "임베드를 찾을 수 없습니다.");
        }
        return toResponse(requireEmbed(id));
    }

    @Transactional
    public void deleteEmbed(long id) {
        requireEmbed(id);
        embedMapper.deleteEmbed(id);
        log.info("[EMBED] 임베드 삭제 id={}", id);
    }

    private EmbedWriteInternalRequest toWriteParams(
            Long id, EmbedUpsertRequest request, UserPrincipal principal) {
        String slug = ContentSlug.normalize(request.contentSlug());
        if (slug == null || slug.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "발행 콘텐츠 슬러그를 입력하세요.");
        }
        Long published = embedMapper.countPublishedContentBySlug(slug);
        if (published == null || published == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "발행된 콘텐츠를 찾을 수 없습니다: " + slug
                            + " (발행 상태·만료·휴지통 여부를 확인하세요)");
        }
        String theme = request.theme() == null || request.theme().isBlank()
                ? "AUTO"
                : request.theme().trim().toUpperCase(Locale.ROOT);
        if (!THEMES.contains(theme)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "테마는 AUTO, LIGHT, DARK 중 하나여야 합니다.");
        }
        int maxWidth = request.maxWidthPx() == null ? 720 : request.maxWidthPx();
        return new EmbedWriteInternalRequest(
                id,
                request.name().trim(),
                slug,
                null,
                embedDomainSupport.normalizeDomains(request.allowedDomains()),
                theme,
                maxWidth,
                request.showTitle() == null || request.showTitle(),
                request.enabled() == null || request.enabled(),
                principal != null ? principal.userId() : null);
    }

    private EmbedInternalResponse requireEmbed(long id) {
        EmbedInternalResponse row = embedMapper.selectEmbedById(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "임베드를 찾을 수 없습니다.");
        }
        return row;
    }

    private String generateEmbedKey() {
        byte[] bytes = new byte[18];
        secureRandom.nextBytes(bytes);
        return "emb_" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private EmbedResponse toResponse(EmbedInternalResponse row) {
        String base = publicBaseUrl == null ? "" : publicBaseUrl.replaceAll("/+$", "");
        String scriptUrl = base + "/api/embed/v1/" + row.embedKey() + ".js";
        String jsonUrl = base + "/api/embed/v1/" + row.embedKey();
        String snippet = "<div data-sunset-embed=\"" + row.embedKey() + "\"></div>\n"
                + "<script async src=\"" + scriptUrl + "\"></script>";
        return new EmbedResponse(
                row.id(), row.name(), row.contentSlug(), row.contentTitle(),
                Boolean.TRUE.equals(row.contentPublished()), row.embedKey(),
                embedDomainSupport.parseDomains(row.allowedDomains()), row.theme(),
                row.maxWidthPx(), Boolean.TRUE.equals(row.showTitle()),
                Boolean.TRUE.equals(row.enabled()), row.viewCount(), row.lastViewedAt(),
                snippet, scriptUrl, jsonUrl, row.createdAt(), row.updatedAt());
    }
}
