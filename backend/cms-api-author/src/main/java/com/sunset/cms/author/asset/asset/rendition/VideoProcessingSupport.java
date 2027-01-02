package com.sunset.cms.author.asset.asset.rendition;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;

/**
 * 동영상 자산 처리(ffprobe 메타데이터 추출, 포스터 썸네일, 재생용 MP4 사본 생성).
 *
 * <p>서버에 ffmpeg/ffprobe가 있어야 동작한다. 없으면 껍데기 성공으로 처리하지 않고
 * 설치 안내를 담은 실패로 남겨 자산 처리 상태가 FAILED로 표시된다.
 * 명령은 셸을 거치지 않고 인자 배열로만 실행하며, 입력은 임시 디렉터리에만 둔다.</p>
 */
@Slf4j
public class VideoProcessingSupport {

    /** 처리 결과. 바이트 배열은 스토리지 업로드 후 버려지는 내부 전달용이다. */
    public record Result(
            Map<String, Object> videoMetadata, byte[] posterJpeg, byte[] playbackMp4) {}

    private record Probe(
            double durationSeconds,
            int width,
            int height,
            String videoCodec,
            String audioCodec,
            Double frameRate,
            Long bitRate,
            boolean hasAudio) {}

    private final String ffmpegPath;
    private final String ffprobePath;
    private final int timeoutSeconds;
    private final int maxDurationSeconds;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public VideoProcessingSupport(
            String ffmpegPath, String ffprobePath, int timeoutSeconds, int maxDurationSeconds) {
        this.ffmpegPath = blankToDefault(ffmpegPath, "ffmpeg");
        this.ffprobePath = blankToDefault(ffprobePath, "ffprobe");
        this.timeoutSeconds = Math.max(10, timeoutSeconds);
        this.maxDurationSeconds = Math.max(1, maxDurationSeconds);
    }

    /**
     * 원본 바이트를 처리한다.
     *
     * @throws IllegalStateException ffmpeg 부재·손상 파일·길이 초과·변환 실패 시(사유 포함)
     */
    public Result process(byte[] originalBytes, String mimeType) {
        Path dir = null;
        try {
            dir = Files.createTempDirectory("sunset-video-");
            Path input = dir.resolve("input" + extensionFor(mimeType));
            Files.write(input, originalBytes);
            Probe probe = probe(input);
            if (probe.durationSeconds() > maxDurationSeconds) {
                throw new IllegalStateException(
                        "동영상 길이가 허용 상한(" + maxDurationSeconds + "초)을 초과했습니다: "
                                + Math.round(probe.durationSeconds()) + "초");
            }
            byte[] poster = extractPoster(dir, input, probe.durationSeconds());
            byte[] playback = transcodePlayback(dir, input, probe.hasAudio());
            Map<String, Object> metadata = new HashMap<>();
            metadata.put("durationSeconds", round3(probe.durationSeconds()));
            metadata.put("width", probe.width());
            metadata.put("height", probe.height());
            metadata.put("videoCodec", probe.videoCodec());
            metadata.put("audioCodec", probe.audioCodec());
            metadata.put("hasAudio", probe.hasAudio());
            metadata.put("frameRate", probe.frameRate());
            metadata.put("bitRate", probe.bitRate());
            metadata.put("posterAtSeconds", round3(posterSecond(probe.durationSeconds())));
            metadata.put("processedAt", Instant.now().toString());
            metadata.put("processor", "ffmpeg");
            return new Result(metadata, poster, playback);
        } catch (IOException e) {
            throw new IllegalStateException("동영상 처리 임시 파일 작업에 실패했습니다: " + e.getMessage(), e);
        } finally {
            deleteQuietly(dir);
        }
    }

    private Probe probe(Path input) {
        String json =
                run(
                        List.of(
                                ffprobePath,
                                "-v", "error",
                                "-show_streams",
                                "-show_format",
                                "-of", "json",
                                input.toString()),
                        "ffprobe");
        try {
            JsonNode root = objectMapper.readTree(json);
            JsonNode video = null;
            JsonNode audio = null;
            for (JsonNode stream : root.path("streams")) {
                String type = stream.path("codec_type").asText("");
                if ("video".equals(type) && video == null) {
                    video = stream;
                } else if ("audio".equals(type) && audio == null) {
                    audio = stream;
                }
            }
            if (video == null) {
                throw new IllegalStateException("동영상 스트림을 찾을 수 없습니다. 손상된 파일인지 확인하세요.");
            }
            int width = video.path("width").asInt(0);
            int height = video.path("height").asInt(0);
            if (isRotated(video)) {
                int swap = width;
                width = height;
                height = swap;
            }
            double duration = parseDouble(root.path("format").path("duration").asText(null));
            if (duration <= 0) {
                duration = parseDouble(video.path("duration").asText(null));
            }
            if (duration <= 0 || width <= 0 || height <= 0) {
                throw new IllegalStateException("동영상 길이·해상도를 읽을 수 없습니다. 손상된 파일인지 확인하세요.");
            }
            long bitRate = root.path("format").path("bit_rate").asLong(0L);
            return new Probe(
                    duration,
                    width,
                    height,
                    textOrNull(video.path("codec_name")),
                    audio == null ? null : textOrNull(audio.path("codec_name")),
                    frameRate(video),
                    bitRate > 0 ? bitRate : null,
                    audio != null);
        } catch (IOException e) {
            throw new IllegalStateException("ffprobe 결과 해석에 실패했습니다: " + e.getMessage(), e);
        }
    }

    private byte[] extractPoster(Path dir, Path input, double durationSeconds) throws IOException {
        Path poster = dir.resolve("thumbnail.jpg");
        List<String> command = new ArrayList<>(List.of(
                ffmpegPath, "-y",
                "-ss", String.valueOf(posterSecond(durationSeconds)),
                "-i", input.toString(),
                "-frames:v", "1",
                "-vf", "scale='min(640,iw)':-2",
                "-q:v", "3",
                poster.toString()));
        try {
            run(command, "ffmpeg 포스터 추출");
        } catch (IllegalStateException firstFailure) {
            // 첫 프레임이 깨진 파일은 0초 지점으로 한 번 더 시도한다.
            command.set(3, "0");
            run(command, "ffmpeg 포스터 추출");
        }
        return readNonEmpty(poster, "포스터 썸네일");
    }

    private byte[] transcodePlayback(Path dir, Path input, boolean hasAudio) throws IOException {
        Path playback = dir.resolve("playback.mp4");
        List<String> command = new ArrayList<>(List.of(
                ffmpegPath, "-y",
                "-i", input.toString(),
                "-map", "0:v:0"));
        if (hasAudio) {
            command.addAll(List.of("-map", "0:a:0"));
        }
        command.addAll(List.of(
                "-vf", "scale='min(1920,iw)':-2",
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "23",
                "-pix_fmt", "yuv420p"));
        if (hasAudio) {
            command.addAll(List.of("-c:a", "aac", "-b:a", "128k"));
        }
        command.addAll(List.of("-movflags", "+faststart", playback.toString()));
        run(command, "ffmpeg 재생용 변환");
        return readNonEmpty(playback, "재생용 MP4");
    }

    private String run(List<String> command, String label) {
        Process process;
        try {
            process =
                    new ProcessBuilder(command)
                            .redirectErrorStream(true)
                            .start();
        } catch (IOException e) {
            throw new IllegalStateException(
                    label + " 실행에 실패했습니다. 서버에 ffmpeg가 설치돼 있는지, "
                            + "cms.assets.video.ffmpeg-path 설정을 확인하세요: " + e.getMessage(),
                    e);
        }
        try {
            // 출력이 파이프 버퍼를 채워 교착하지 않도록 비동기로 읽는다.
            java.util.concurrent.CompletableFuture<byte[]> output =
                    java.util.concurrent.CompletableFuture.supplyAsync(
                            () -> {
                                try {
                                    return process.getInputStream().readAllBytes();
                                } catch (IOException e) {
                                    return new byte[0];
                                }
                            });
            if (!process.waitFor(timeoutSeconds, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                throw new IllegalStateException(
                        label + "가 제한 시간(" + timeoutSeconds + "초)을 초과했습니다.");
            }
            String text = new String(output.get(5, TimeUnit.SECONDS), StandardCharsets.UTF_8);
            if (process.exitValue() != 0) {
                throw new IllegalStateException(label + " 실패: " + tail(text));
            }
            return text;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            process.destroyForcibly();
            throw new IllegalStateException(label + "가 중단됐습니다.", e);
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException e) {
            process.destroyForcibly();
            throw new IllegalStateException(label + " 출력 수집에 실패했습니다.", e);
        }
    }

    private static byte[] readNonEmpty(Path path, String label) throws IOException {
        if (!Files.exists(path) || Files.size(path) == 0) {
            throw new IllegalStateException(label + " 생성 결과가 비어 있습니다.");
        }
        return Files.readAllBytes(path);
    }

    private static double posterSecond(double durationSeconds) {
        return Math.min(1.0, durationSeconds / 2.0);
    }

    private static boolean isRotated(JsonNode video) {
        for (JsonNode sideData : video.path("side_data_list")) {
            int rotation = Math.abs(sideData.path("rotation").asInt(0)) % 180;
            if (rotation == 90) {
                return true;
            }
        }
        String rotate = video.path("tags").path("rotate").asText("");
        return "90".equals(rotate) || "270".equals(rotate);
    }

    private static Double frameRate(JsonNode video) {
        String rate = video.path("avg_frame_rate").asText("");
        String[] parts = rate.split("/", 2);
        if (parts.length == 2) {
            double numerator = parseDouble(parts[0]);
            double denominator = parseDouble(parts[1]);
            if (numerator > 0 && denominator > 0) {
                return round3(numerator / denominator);
            }
        }
        return null;
    }

    private static double parseDouble(String value) {
        if (value == null || value.isBlank()) {
            return 0;
        }
        try {
            return Double.parseDouble(value.trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static String textOrNull(JsonNode node) {
        String text = node.asText("");
        return text.isBlank() ? null : text;
    }

    private static double round3(double value) {
        return Math.round(value * 1000.0) / 1000.0;
    }

    private static String extensionFor(String mimeType) {
        if (mimeType == null) {
            return ".bin";
        }
        return switch (mimeType.trim().toLowerCase(java.util.Locale.ROOT)) {
            case "video/mp4" -> ".mp4";
            case "video/webm" -> ".webm";
            case "video/quicktime" -> ".mov";
            default -> ".bin";
        };
    }

    private static String blankToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private static String tail(String text) {
        String trimmed = text == null ? "" : text.trim();
        return trimmed.length() > 500 ? trimmed.substring(trimmed.length() - 500) : trimmed;
    }

    private static void deleteQuietly(Path dir) {
        if (dir == null) {
            return;
        }
        try (java.util.stream.Stream<Path> walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException e) {
                    log.debug("동영상 임시 파일 삭제 실패: {}", path);
                }
            });
        } catch (IOException e) {
            log.debug("동영상 임시 디렉터리 정리 실패: {}", dir);
        }
    }
}
