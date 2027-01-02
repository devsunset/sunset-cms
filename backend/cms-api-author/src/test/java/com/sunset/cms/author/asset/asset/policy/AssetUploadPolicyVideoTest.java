package com.sunset.cms.author.asset.asset.policy;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

/** 동영상 업로드 정책(MIME·확장자·매직 넘버·처리 대상) 검증. */
class AssetUploadPolicyVideoTest {

    @Test
    void videoMimesAreAllowedAndRequireProcessing() {
        assertThat(AssetUploadPolicy.isAllowedMime("video/mp4")).isTrue();
        assertThat(AssetUploadPolicy.isAllowedMime("video/webm")).isTrue();
        assertThat(AssetUploadPolicy.isAllowedMime("video/quicktime")).isTrue();
        assertThat(AssetUploadPolicy.isVideoMime("video/mp4")).isTrue();
        assertThat(AssetUploadPolicy.requiresAsyncRendition("video/mp4")).isTrue();
        assertThat(AssetUploadPolicy.isExtensionAllowed("video/mp4", "clip.MP4")).isTrue();
        assertThat(AssetUploadPolicy.isExtensionAllowed("video/quicktime", "clip.mov")).isTrue();
        assertThat(AssetUploadPolicy.isExtensionAllowed("video/mp4", "clip.mov")).isFalse();
        assertThat(AssetUploadPolicy.isFileSizeAllowed("video/mp4", 200L * 1024 * 1024)).isTrue();
        assertThat(AssetUploadPolicy.isFileSizeAllowed("video/mp4", 201L * 1024 * 1024)).isFalse();
    }

    @Test
    void magicBytesAreCheckedPerContainer() {
        byte[] mp4 = new byte[16];
        System.arraycopy("ftypisom".getBytes(StandardCharsets.US_ASCII), 0, mp4, 4, 8);
        assertThat(AssetUploadPolicy.matchesMagic("video/mp4", mp4)).isTrue();
        assertThat(AssetUploadPolicy.matchesMagic("video/quicktime", mp4)).isTrue();
        assertThat(AssetUploadPolicy.matchesMagic("video/webm", mp4)).isFalse();

        byte[] webm = {(byte) 0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, 0, 0, 0, 0};
        assertThat(AssetUploadPolicy.matchesMagic("video/webm", webm)).isTrue();
        assertThat(AssetUploadPolicy.matchesMagic("video/mp4", webm)).isFalse();
        assertThat(AssetUploadPolicy.matchesMagic("video/mp4", "not a video".getBytes(StandardCharsets.UTF_8)))
                .isFalse();
    }
}
