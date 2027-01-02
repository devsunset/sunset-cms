package com.sunset.cms.publish.embed.service;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.apitoken.service.ApiTokenVerifyService;
import com.sunset.cms.infra.apitoken.service.support.ApiTokenSupport;
import com.sunset.cms.infra.embed.service.support.EmbedDomainSupport;
import com.sunset.cms.publish.content.service.PublishService;
import com.sunset.cms.publish.embed.dto.request.EmbedViewRecordRequest;
import com.sunset.cms.publish.embed.dto.response.EmbedContentResponse;
import com.sunset.cms.publish.embed.dto.response.EmbedDefinitionInternalResponse;
import com.sunset.cms.publish.embed.dto.response.HeadlessContentResponse;
import com.sunset.cms.publish.embed.mapper.EmbedPublishMapper;
import com.sunset.cms.publish.embed.service.support.EmbedContentSupport;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 외부 임베드·헤드리스 제공. 임베드 JSON은 허용 도메인에서 온 요청만,
 * 헤드리스 JSON은 HEADLESS_READ 범위 토큰만 허용한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class EmbedPublishService {

    private final EmbedPublishMapper embedPublishMapper;
    private final PublishService publishService;
    private final EmbedDomainSupport embedDomainSupport;
    private final EmbedContentSupport embedContentSupport;
    private final ApiTokenVerifyService apiTokenVerifyService;

    /** 허용 도메인 검사 결과와 함께 임베드 JSON을 반환한다. */
    @Transactional
    public EmbedContentResponse embedContent(String embedKey, String origin, String referer) {
        EmbedDefinitionInternalResponse embed = requireEnabledEmbed(embedKey);
        if (!embedDomainSupport.isAllowed(embed.allowedDomains(), origin, referer)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED,
                    "이 도메인에서는 임베드를 사용할 수 없습니다. 관리자에게 허용 도메인 등록을 요청하세요.");
        }
        ContentResponse content = publishService.findPublishedBySlug(embed.contentSlug());
        embedPublishMapper.updateEmbedView(new EmbedViewRecordRequest(embed.id()));
        return new EmbedContentResponse(
                embed.embedKey(),
                content.title(),
                content.slug(),
                embedContentSupport.summary(content.metadata()),
                embedContentSupport.paragraphs(content.metadata()),
                content.publishedAt() == null ? null : content.publishedAt().toString(),
                canonicalPath(content),
                embed.theme(),
                embed.maxWidthPx(),
                Boolean.TRUE.equals(embed.showTitle()));
    }

    /** CORS 허용 Origin 값. 허용 도메인이 아니면 null이다. */
    public String allowedOrigin(String embedKey, String origin, String referer) {
        EmbedDefinitionInternalResponse embed = embedPublishMapper.selectEmbedByKey(embedKey);
        if (embed == null || !Boolean.TRUE.equals(embed.enabled())) {
            return null;
        }
        return embedDomainSupport.allowedOrigin(embed.allowedDomains(), origin, referer);
    }

    /** 토큰 인증 헤드리스 콘텐츠 조회(HEADLESS_READ 범위 필요). */
    public HeadlessContentResponse headlessContent(String presentedToken, String clientIp, String slug) {
        apiTokenVerifyService.verify(presentedToken, ApiTokenSupport.SCOPE_HEADLESS_READ, clientIp);
        ContentResponse content = publishService.findPublishedBySlug(slug);
        return new HeadlessContentResponse(
                content.id(),
                content.title(),
                content.slug(),
                embedContentSupport.summary(content.metadata()),
                embedContentSupport.paragraphs(content.metadata()),
                embedContentSupport.blocks(content.metadata()),
                content.publishedAt() == null ? null : content.publishedAt().toString(),
                canonicalPath(content));
    }

    /**
     * 임베드 스크립트. 코드 조각의 div를 찾아 JSON을 불러와 텍스트로만 렌더링한다
     * (innerHTML을 쓰지 않아 콘텐츠 HTML이 외부 페이지에 주입되지 않는다).
     */
    public String embedScript(String embedKey, String apiBaseUrl) {
        EmbedDefinitionInternalResponse embed = requireEnabledEmbed(embedKey);
        String jsonUrl = apiBaseUrl + "/api/embed/v1/" + embed.embedKey();
        return """
                (function () {
                  const key = "%s";
                  const jsonUrl = "%s";
                  function render(el, data) {
                    el.innerHTML = "";
                    const box = document.createElement("article");
                    const dark = data.theme === "DARK" ||
                      (data.theme === "AUTO" && window.matchMedia &&
                       window.matchMedia("(prefers-color-scheme: dark)").matches);
                    box.style.cssText = "font-family:system-ui,-apple-system,'Segoe UI',sans-serif;" +
                      "line-height:1.65;padding:20px 22px;border-radius:12px;border:1px solid " +
                      (dark ? "#2a2f3a;background:#14171d;color:#e8ebf0;" : "#e3e6ec;background:#fff;color:#161a22;") +
                      "max-width:" + (data.maxWidthPx || 720) + "px;box-sizing:border-box;";
                    if (data.showTitle && data.title) {
                      const h = document.createElement("h2");
                      h.textContent = data.title;
                      h.style.cssText = "margin:0 0 10px;font-size:22px;line-height:1.35;";
                      box.appendChild(h);
                    }
                    if (data.summary) {
                      const s = document.createElement("p");
                      s.textContent = data.summary;
                      s.style.cssText = "margin:0 0 12px;opacity:.82;";
                      box.appendChild(s);
                    }
                    (data.paragraphs || []).forEach(function (text) {
                      const p = document.createElement("p");
                      p.textContent = text;
                      p.style.cssText = "margin:0 0 10px;white-space:pre-wrap;";
                      box.appendChild(p);
                    });
                    el.appendChild(box);
                  }
                  function load() {
                    const nodes = document.querySelectorAll('[data-sunset-embed="' + key + '"]');
                    nodes.forEach(function (el) {
                      fetch(jsonUrl, { headers: { "Accept": "application/json" } })
                        .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
                        .then(function (body) { render(el, body.data || body); })
                        .catch(function () {
                          el.textContent = "콘텐츠를 불러오지 못했습니다.";
                        });
                    });
                  }
                  if (document.readyState === "loading") {
                    document.addEventListener("DOMContentLoaded", load);
                  } else { load(); }
                })();
                """.formatted(embed.embedKey(), jsonUrl);
    }

    private EmbedDefinitionInternalResponse requireEnabledEmbed(String embedKey) {
        EmbedDefinitionInternalResponse embed = embedKey == null
                ? null
                : embedPublishMapper.selectEmbedByKey(embedKey.trim());
        if (embed == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "임베드를 찾을 수 없습니다.");
        }
        if (!Boolean.TRUE.equals(embed.enabled())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "비활성화된 임베드입니다.");
        }
        return embed;
    }

    private static String canonicalPath(ContentResponse content) {
        String nodePath = content.siteNodePath();
        if (nodePath == null || nodePath.isBlank()) {
            return "/" + content.slug();
        }
        return "/" + nodePath.replaceAll("^/+|/+$", "") + "/" + content.slug();
    }
}
