package com.sunset.cms.author.site.branding.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.branding.controller.BrandingController;
import com.sunset.cms.author.site.branding.dto.request.BrandingUpdateRequest;
import com.sunset.cms.author.site.branding.service.support.BrandingImageValidator;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.Arrays;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.prepost.PreAuthorize;

/** 브랜딩 저장·업로드 검증·권한 선언 테스트. */
class BrandingServiceTest {

    private final SiteConfigMapper mapper = mock(SiteConfigMapper.class);
    private final SiteConfigService siteConfigService = mock(SiteConfigService.class);
    private final ObjectStorage storage = mock(ObjectStorage.class);
    private final BrandingService service = new BrandingService(mapper, siteConfigService, storage);

    private static byte[] pngBytes(int width, int height) throws Exception {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    @Test
    void blankTextIsStoredAsNullForEnvFallback() {
        when(mapper.selectBranding()).thenReturn(new SiteBrandingInternalResponse(
                null, null, null, null, null, null, "admin", OffsetDateTime.now()));

        var result = service.updateText(new BrandingUpdateRequest("  ", "#b08d57"), "admin");

        verify(mapper).upsertBrandingText(null, "#B08D57", "admin");
        verify(siteConfigService).invalidate();
        assertThat(result.siteName()).isNull();
    }

    @Test
    void uploadLogoValidatesAndReplacesOldObject() throws Exception {
        when(mapper.selectBranding()).thenReturn(
                new SiteBrandingInternalResponse(
                        "이름", "branding/old.png", "image/png", null, null, null, "admin",
                        OffsetDateTime.now()),
                new SiteBrandingInternalResponse(
                        "이름", "branding/logo-new.png", "image/png", null, null, null, "admin",
                        OffsetDateTime.now()));
        MockMultipartFile file = new MockMultipartFile(
                "file", "logo.png", "image/png", pngBytes(120, 40));

        var result = service.uploadLogo(file, "admin");

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        verify(storage).putObject(keyCaptor.capture(), any(byte[].class), eq("image/png"));
        assertThat(keyCaptor.getValue()).startsWith("branding/logo-").endsWith(".png");
        verify(mapper).upsertBrandingLogo(keyCaptor.getValue(), "image/png", "admin");
        verify(storage).deleteObject("branding/old.png");
        assertThat(result.logoUrl()).startsWith("/api/admin/site/branding/logo?v=");
    }

    @Test
    void svgAndFakeImagesAreRejected() {
        byte[] svg = "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"
                .getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> BrandingImageValidator.validateLogo(svg))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SITE_BRANDING_FILE_INVALID);

        // PNG 매직 바이트만 흉내 낸 위조 파일은 디코딩 단계에서 걸린다.
        byte[] fakePng = new byte[] {
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4};
        assertThatThrownBy(() -> BrandingImageValidator.validateLogo(fakePng))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void oversizedAndTooLargeDimensionAreRejected() throws Exception {
        byte[] big = new byte[(int) BrandingImageValidator.LOGO_MAX_BYTES + 1];
        System.arraycopy(pngBytes(4, 4), 0, big, 0, 8);
        assertThatThrownBy(() -> BrandingImageValidator.validateLogo(big))
                .isInstanceOf(BusinessException.class);

        assertThatThrownBy(() -> BrandingImageValidator.validateFavicon(pngBytes(600, 600)))
                .isInstanceOf(BusinessException.class);
        // ICO는 파비콘에서만 허용된다.
        byte[] ico = new byte[] {0, 0, 1, 0, 1, 0, 16, 16};
        assertThat(BrandingImageValidator.validateFavicon(ico).contentType())
                .isEqualTo("image/x-icon");
        assertThatThrownBy(() -> BrandingImageValidator.validateLogo(ico))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void dbFailureDeletesNewlyUploadedObject() throws Exception {
        when(mapper.selectBranding()).thenReturn(null);
        doThrow(new RuntimeException("db down"))
                .when(mapper).upsertBrandingLogo(any(), any(), any());
        MockMultipartFile file = new MockMultipartFile(
                "file", "logo.png", "image/png", pngBytes(10, 10));

        assertThatThrownBy(() -> service.uploadLogo(file, "admin"))
                .isInstanceOf(RuntimeException.class);

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        verify(storage).putObject(keyCaptor.capture(), any(byte[].class), eq("image/png"));
        verify(storage).deleteObject(keyCaptor.getValue());
    }

    @Test
    void deleteLogoClearsKeyAndRemovesObject() {
        when(mapper.selectBranding()).thenReturn(
                new SiteBrandingInternalResponse(
                        null, "branding/old.png", "image/png", null, null, null, "admin",
                        OffsetDateTime.now()),
                new SiteBrandingInternalResponse(
                        null, null, null, null, null, null, "admin", OffsetDateTime.now()));

        var result = service.deleteLogo("admin");

        verify(mapper).upsertBrandingLogo(null, null, "admin");
        verify(storage).deleteObject("branding/old.png");
        verify(storage, never()).putObject(any(), any(), any());
        assertThat(result.logoUrl()).isNull();
    }

    @Test
    void controllerDeclaresBrandingPermissions() {
        var expressions = Arrays.stream(BrandingController.class.getDeclaredMethods())
                .map(BrandingServiceTest::preAuthorizeValue)
                .filter(value -> value != null)
                .toList();
        assertThat(expressions).contains(
                "@perm.has('SITE_BRANDING','READ')",
                "@perm.has('SITE_BRANDING','UPDATE')");
    }

    private static String preAuthorizeValue(Method method) {
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        return annotation == null ? null : annotation.value();
    }
}
