-- V28 동영상 자산 처리.
--
-- 동영상(mp4/webm/mov) 업로드를 허용하고, 업로드 직후 비동기 렌디션 파이프라인이
-- ffprobe 메타데이터(길이·해상도·코덱·프레임레이트)와 포스터 썸네일(thumbnail.jpg),
-- 재생용 H.264 MP4 사본(playback.mp4)을 만든다. 결과는 기존 자산 구조를 그대로 쓴다.
--   - 처리 상태: cms_asset.processing_state (PROCESSING → PROCESSED/FAILED)
--   - 메타데이터: cms_asset.technical_metadata.video
--   - 파생 파일: cms_asset.technical_metadata.derivatives (kind=video_poster/video_playback)
--   - 해상도: cms_asset.width/height (프로브 실측값으로 갱신)
-- 별도 테이블을 만들지 않는 이유는 이미지 WebP 렌디션과 같은 상태·이력 규칙을
-- 공유해야 재처리·실패 표시·버전 스냅샷이 한 경로로 동작하기 때문이다.

CREATE INDEX idx_cms_asset_video_processing
    ON cms_asset (processing_state, created_at DESC)
    WHERE mime_type LIKE 'video/%' AND deleted = FALSE;
COMMENT ON INDEX idx_cms_asset_video_processing IS '동영상 자산 처리 상태 조회·미처리 점검 최적화';

COMMENT ON COLUMN cms_asset.technical_metadata IS
    '렌디션·파생 목록(derivatives), 처리기 정보(processor), 동영상 메타데이터(video: 길이·코덱·해상도 등) 기술 메타';
