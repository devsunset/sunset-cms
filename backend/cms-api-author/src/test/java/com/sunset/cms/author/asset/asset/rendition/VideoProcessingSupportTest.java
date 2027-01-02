package com.sunset.cms.author.asset.asset.rendition;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * 실제 ffmpeg로 만든 동영상의 메타데이터·포스터·재생용 사본 생성 검증.
 * ffmpeg가 없는 환경에서는 건너뛰고, 없는 경로를 지정하면 실패로 남는지 확인한다.
 */
class VideoProcessingSupportTest {

    @TempDir
    Path tempDir;

    private static boolean ffmpegAvailable() {
        try {
            Process process = new ProcessBuilder("ffmpeg", "-version")
                    .redirectErrorStream(true)
                    .start();
            process.getInputStream().readAllBytes();
            return process.waitFor() == 0;
        } catch (IOException | InterruptedException e) {
            return false;
        }
    }

    @Test
    void processesRealVideoIntoPosterAndPlayback() throws IOException, InterruptedException {
        assumeTrue(ffmpegAvailable(), "ffmpeg가 없어 동영상 실처리 테스트를 건너뜁니다");
        Path source = tempDir.resolve("source.mp4");
        Process generate = new ProcessBuilder(
                        "ffmpeg", "-y",
                        "-f", "lavfi", "-i", "testsrc=duration=2:size=320x240:rate=10",
                        "-f", "lavfi", "-i", "sine=frequency=440:duration=2",
                        "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
                        source.toString())
                .redirectErrorStream(true)
                .start();
        generate.getInputStream().readAllBytes();
        assertThat(generate.waitFor()).isZero();

        VideoProcessingSupport support = new VideoProcessingSupport("ffmpeg", "ffprobe", 120, 7200);
        VideoProcessingSupport.Result result =
                support.process(Files.readAllBytes(source), "video/mp4");

        assertThat(result.videoMetadata())
                .containsEntry("width", 320)
                .containsEntry("height", 240)
                .containsEntry("videoCodec", "h264")
                .containsEntry("hasAudio", true);
        assertThat((Double) result.videoMetadata().get("durationSeconds")).isBetween(1.5, 2.5);
        // 포스터는 JPEG, 재생용 사본은 MP4(ftyp)여야 한다.
        assertThat(result.posterJpeg()[0]).isEqualTo((byte) 0xFF);
        assertThat(result.posterJpeg()[1]).isEqualTo((byte) 0xD8);
        assertThat(new String(result.playbackMp4(), 4, 4, java.nio.charset.StandardCharsets.US_ASCII))
                .isEqualTo("ftyp");
    }

    @Test
    void missingFfmpegFailsWithGuidanceInsteadOfFakeSuccess() {
        VideoProcessingSupport support =
                new VideoProcessingSupport("ffmpeg-does-not-exist-xyz", "ffprobe-does-not-exist-xyz", 30, 7200);
        assertThatThrownBy(() -> support.process(new byte[] {1, 2, 3}, "video/mp4"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ffmpeg");
    }

    @Test
    void corruptedVideoFails() {
        assumeTrue(ffmpegAvailable(), "ffmpeg가 없어 손상 파일 테스트를 건너뜁니다");
        VideoProcessingSupport support = new VideoProcessingSupport("ffmpeg", "ffprobe", 30, 7200);
        assertThatThrownBy(() -> support.process("not a video".getBytes(), "video/mp4"))
                .isInstanceOf(IllegalStateException.class);
    }
}
