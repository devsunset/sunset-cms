import { describe, expect, it } from 'vitest';

import type { AssetResponse } from '../types/asset';
import {
  formatVideoDuration,
  isVideoAsset,
  videoAssetInfo,
  videoPlaybackUrl,
  videoPosterUrl,
  videoProcessingLabel,
} from './video-asset';

function videoAsset(overrides: Partial<AssetResponse> = {}): AssetResponse {
  return {
    id: 7,
    name: 'intro.mp4',
    mimeType: 'video/mp4',
    fileSize: 1024,
    width: 1920,
    height: 1080,
    processingState: 'PROCESSED',
    technicalMetadata: {
      video: {
        durationSeconds: 95.4,
        width: 1920,
        height: 1080,
        videoCodec: 'h264',
        audioCodec: 'aac',
        hasAudio: true,
        frameRate: 29.97,
      },
      derivatives: [
        { kind: 'video_poster', key: 'assets/7/thumbnail.jpg' },
        { kind: 'video_playback', key: 'assets/7/playback.mp4' },
      ],
    },
    ...overrides,
  } as AssetResponse;
}

describe('video-asset', () => {
  it('동영상 자산과 메타데이터를 해석한다', () => {
    const asset = videoAsset();
    expect(isVideoAsset(asset)).toBe(true);
    expect(videoAssetInfo(asset).videoCodec).toBe('h264');
    expect(videoPlaybackUrl(asset)).toContain('/renditions/playback.mp4');
    expect(videoPosterUrl(asset)).toContain('/renditions/thumbnail.jpg');
  });

  it('처리 중이면 원본으로 재생하고 처리 상태를 알린다', () => {
    const asset = videoAsset({ processingState: 'PROCESSING', technicalMetadata: undefined });
    expect(videoPlaybackUrl(asset)).toContain('/original');
    expect(videoPosterUrl(asset)).toBeNull();
    expect(videoProcessingLabel(asset)).toBe('동영상 처리 중');
  });

  it('길이를 m:ss와 h:mm:ss로 표시한다', () => {
    expect(formatVideoDuration(95.4)).toBe('1:35');
    expect(formatVideoDuration(3725)).toBe('1:02:05');
    expect(formatVideoDuration(null)).toBeNull();
  });
});
