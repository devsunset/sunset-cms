/**
 * 자산 fileKey(`{group}/{storageUuid}/v1/{파일명}`)에서 공개 경로를 만든다.
 * 공개 앱 `/assets/[storageUuid]/[resource]`와 시드 데이터가 쓰는 규칙과 동일하다.
 * 공개 화면에 그대로 노출되는 값(히어로 이미지 등)은 Author 프록시 경로가 아니라
 * 이 공개 경로로 저장해야 한다.
 */
export function assetPublishUrl(fileKey: string): string | null {
  const segments = fileKey
    .replaceAll('\\', '/')
    .split('/')
    .filter((seg) => seg.length > 0);
  const uuid = segments
    .find((seg) => /^[a-f0-9]{32}$/i.test(seg))
    ?.toLowerCase();
  const fileName = segments.at(-1);
  if (uuid == null || fileName == null || fileName === uuid) return null;
  return `/assets/${uuid}/${encodeURIComponent(fileName)}`;
}

/**
 * 공개 자산 경로(`/assets/{uuid}/{파일}`)를 Author 미리보기 경로로 바꾼다.
 * Author 앱에는 `/assets/...` 라우트가 없고 `/asset/admin/...`이 같은 자산을 서빙한다.
 * 그 외 값(외부 https·시드 경로)은 그대로 둔다.
 */
export function assetPreviewUrl(url: string): string {
  return url.startsWith('/assets/')
    ? `/asset/admin/${url.slice('/assets/'.length)}`
    : url;
}
