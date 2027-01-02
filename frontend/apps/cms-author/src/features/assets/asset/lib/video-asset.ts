import type { AssetResponse } from '@/features/assets/asset/types/asset';

/** 동영상 자산의 처리 결과(technical_metadata.video·derivatives) 해석. */
export type VideoAssetInfo = Readonly<{
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  hasAudio: boolean;
  frameRate: number | null;
  posterVariant: string | null;
  playbackVariant: string | null;
}>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

export function isVideoAsset(asset: Pick<AssetResponse, 'mimeType'>): boolean {
  return (asset.mimeType ?? '').toLowerCase().startsWith('video/');
}

export function videoAssetInfo(asset: AssetResponse): VideoAssetInfo {
  const tech = asRecord(asset.technicalMetadata);
  const video = asRecord(tech?.video);
  let posterVariant: string | null = null;
  let playbackVariant: string | null = null;
  const derivatives = tech?.derivatives;
  if (Array.isArray(derivatives)) {
    for (const item of derivatives) {
      const rec = asRecord(item);
      const key = asText(rec?.key);
      if (rec == null || key == null) continue;
      const variant = key.split('/').pop() ?? null;
      if (rec.kind === 'video_poster') posterVariant = variant;
      if (rec.kind === 'video_playback') playbackVariant = variant;
    }
  }
  return {
    durationSeconds: asNumber(video?.durationSeconds),
    width: asNumber(video?.width) ?? asset.width ?? null,
    height: asNumber(video?.height) ?? asset.height ?? null,
    videoCodec: asText(video?.videoCodec),
    audioCodec: asText(video?.audioCodec),
    hasAudio: video?.hasAudio === true,
    frameRate: asNumber(video?.frameRate),
    posterVariant,
    playbackVariant,
  };
}

/** 재생 URL: 처리 완료 시 재생용 MP4 사본, 아니면 원본. */
export function videoPlaybackUrl(asset: AssetResponse): string {
  const info = videoAssetInfo(asset);
  if (info.playbackVariant != null) {
    return `/api/admin/assets/${asset.id}/renditions/${encodeURIComponent(info.playbackVariant)}`;
  }
  return `/api/admin/assets/${asset.id}/original`;
}

export function videoPosterUrl(asset: AssetResponse): string | null {
  const info = videoAssetInfo(asset);
  return info.posterVariant == null
    ? null
    : `/api/admin/assets/${asset.id}/renditions/${encodeURIComponent(info.posterVariant)}`;
}

/** 초 단위 길이를 m:ss 또는 h:mm:ss로 표시한다. */
export function formatVideoDuration(durationSeconds: number | null): string | null {
  if (durationSeconds == null || durationSeconds < 0) return null;
  const total = Math.round(durationSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, '0') : String(minutes);
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function videoProcessingLabel(asset: AssetResponse): string | null {
  if (!isVideoAsset(asset)) return null;
  switch ((asset.processingState ?? '').toUpperCase()) {
    case 'PROCESSING':
      return '동영상 처리 중';
    case 'FAILED':
      return '동영상 처리 실패';
    case 'PROCESSED':
      return '재생 준비 완료';
    default:
      return null;
  }
}
