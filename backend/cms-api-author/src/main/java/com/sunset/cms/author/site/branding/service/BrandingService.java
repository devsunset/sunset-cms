package com.sunset.cms.author.site.branding.service;

import com.sunset.cms.author.site.branding.dto.request.BrandingUpdateRequest;
import com.sunset.cms.author.site.branding.dto.response.BrandingResponse;
import com.sunset.cms.author.site.branding.service.support.BrandingImageValidator;
import com.sunset.cms.author.site.branding.service.support.BrandingImageValidator.ValidatedImage;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.io.IOException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/**
 * 브랜딩 저장 서비스.
 *
 * <p>저장값이 공개 화면·관리자 화면의 단일 출처다. 빈 값은 NULL로 저장해
 * 설치 환경변수(CMS_BRAND_*)·기본 마크로 폴백하게 한다. 로고·파비콘은
 * 검증 후 오브젝트 스토리지에 새 키로 올리고 DB를 바꾼 뒤 옛 객체를 지운다.
 * DB 저장이 실패하면 방금 올린 객체를 지워 고아 파일을 남기지 않는다.</p>
 */
@Service
@RequiredArgsConstructor
public class BrandingService {

    private final SiteConfigMapper siteConfigMapper;
    private final SiteConfigService siteConfigService;
    private final ObjectStorage objectStorage;

    /** 미리보기 서빙용 파일 본체와 확정된 Content-Type. */
    public record BrandingFile(byte[] bytes, String contentType) {
    }

    @Transactional(readOnly = true)
    public BrandingResponse get() {
        return toResponse(siteConfigMapper.selectBranding());
    }

    @Transactional
    public BrandingResponse updateText(BrandingUpdateRequest request, String actorUserId) {
        String siteName = normalize(request.siteName());
        String primaryColor = normalize(request.primaryColor());
        if (primaryColor != null) {
            primaryColor = primaryColor.toUpperCase();
        }
        siteConfigMapper.upsertBrandingText(siteName, primaryColor, actorUserId);
        siteConfigService.invalidate();
        return toResponse(siteConfigMapper.selectBranding());
    }

    @Transactional
    public BrandingResponse uploadLogo(MultipartFile file, String actorUserId) {
        byte[] bytes = readBytes(file);
        ValidatedImage image = BrandingImageValidator.validateLogo(bytes);
        return replaceFile(true, bytes, image, actorUserId);
    }

    @Transactional
    public BrandingResponse uploadFavicon(MultipartFile file, String actorUserId) {
        byte[] bytes = readBytes(file);
        ValidatedImage image = BrandingImageValidator.validateFavicon(bytes);
        return replaceFile(false, bytes, image, actorUserId);
    }

    @Transactional
    public BrandingResponse deleteLogo(String actorUserId) {
        return replaceFile(true, null, null, actorUserId);
    }

    @Transactional
    public BrandingResponse deleteFavicon(String actorUserId) {
        return replaceFile(false, null, null, actorUserId);
    }

    @Transactional(readOnly = true)
    public BrandingFile logoFile() {
        SiteBrandingInternalResponse row = siteConfigMapper.selectBranding();
        if (row == null || row.logoFileKey() == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "등록된 로고가 없습니다.");
        }
        return new BrandingFile(objectStorage.getObjectBytes(row.logoFileKey()), row.logoContentType());
    }

    @Transactional(readOnly = true)
    public BrandingFile faviconFile() {
        SiteBrandingInternalResponse row = siteConfigMapper.selectBranding();
        if (row == null || row.faviconFileKey() == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "등록된 파비콘이 없습니다.");
        }
        return new BrandingFile(
                objectStorage.getObjectBytes(row.faviconFileKey()), row.faviconContentType());
    }

    private BrandingResponse replaceFile(
            boolean logo, byte[] bytes, ValidatedImage image, String actorUserId) {
        SiteBrandingInternalResponse before = siteConfigMapper.selectBranding();
        String oldKey = before == null ? null : (logo ? before.logoFileKey() : before.faviconFileKey());
        String newKey = null;
        if (bytes != null) {
            newKey = "branding/" + (logo ? "logo-" : "favicon-")
                    + UUID.randomUUID().toString().replace("-", "") + "." + image.extension();
            objectStorage.putObject(newKey, bytes, image.contentType());
        }
        try {
            if (logo) {
                siteConfigMapper.upsertBrandingLogo(
                        newKey, image == null ? null : image.contentType(), actorUserId);
            } else {
                siteConfigMapper.upsertBrandingFavicon(
                        newKey, image == null ? null : image.contentType(), actorUserId);
            }
        } catch (RuntimeException e) {
            if (newKey != null) {
                deleteQuietly(newKey);
            }
            throw e;
        }
        siteConfigService.invalidate();
        if (oldKey != null && !oldKey.equals(newKey)) {
            deleteQuietly(oldKey);
        }
        return toResponse(siteConfigMapper.selectBranding());
    }

    private void deleteQuietly(String fileKey) {
        try {
            objectStorage.deleteObject(fileKey);
        } catch (RuntimeException ignored) {
            // 옛 객체 삭제 실패가 저장 자체를 실패로 만들지는 않는다.
        }
    }

    private byte[] readBytes(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.SITE_BRANDING_FILE_INVALID, "업로드할 파일을 선택해 주세요.");
        }
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SITE_BRANDING_FILE_INVALID, "업로드 파일을 읽을 수 없습니다.");
        }
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private BrandingResponse toResponse(SiteBrandingInternalResponse row) {
        if (row == null) {
            return new BrandingResponse(null, null, null, null, null, null);
        }
        long version = row.updatedAt() == null ? 0L : row.updatedAt().toEpochSecond();
        return new BrandingResponse(
                row.siteName(),
                row.primaryColor(),
                row.logoFileKey() == null ? null : "/api/admin/site/branding/logo?v=" + version,
                row.faviconFileKey() == null ? null : "/api/admin/site/branding/favicon?v=" + version,
                row.updatedBy(),
                row.updatedAt());
    }
}
