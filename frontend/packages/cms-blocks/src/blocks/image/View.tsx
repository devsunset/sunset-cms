import type { ContentBlockViewProps } from '../../manifest';
import {
  resolveImageBlockMobileUrl,
  resolveImageBlockWebUrl,
} from '../../publish/publishAssetUrls';
import { studioAuthorOriginalUrl } from '../../shared/authorAssetUrls';
import type { BlockViewProps, ImageBlockData } from '../../types';

function previewSrc(
  data: ImageBlockData,
  kind: 'web' | 'mobile',
): string | null {
  if (kind === 'web') {
    const id = data.webAssetId;
    if (id === null) {
      return null;
    }
    return studioAuthorOriginalUrl(id);
  }
  const mid = data.mobileAssetId;
  if (mid === null) {
    return null;
  }
  return studioAuthorOriginalUrl(mid);
}

const PLACEHOLDER_CLASS =
  'rounded-lg border border-dashed border-border bg-muted/50 px-3 py-6 text-center text-xs text-muted-foreground';
const FIGURE_CLASS = 'mx-auto w-full max-w-full space-y-2.5 text-center';
const IMG_CLASS = 'mx-auto h-auto max-w-full rounded-lg';
const CAPTION_CLASS = 'w-full text-center text-sm text-muted-foreground';

export function ImageBlockView({ data }: BlockViewProps<ImageBlockData>) {
  const web = previewSrc(data, 'web');
  const mobile = previewSrc(data, 'mobile');
  const webCap = data.webCaption.trim();
  const mobileCap = data.mobileCaption.trim();
  const webAltTrimmed = data.webAlt.trim();
  const mobileAltTrimmed = data.mobileAlt.trim();
  const altAttr = webAltTrimmed.length > 0 ? webAltTrimmed : mobileAltTrimmed;

  if (web == null && mobile == null) {
    return <div className={PLACEHOLDER_CLASS}>이미지 자산을 지정하세요</div>;
  }

  if (web != null && mobile != null) {
    const mobileFig = mobileCap.length > 0 ? mobileCap : webCap;
    return (
      <figure className={FIGURE_CLASS}>
        <picture>
          <source media="(max-width: 767px)" srcSet={mobile} />
          <img src={web} alt={altAttr} className={IMG_CLASS} />
        </picture>
        {webCap.length > 0 ? (
          <figcaption className={`${CAPTION_CLASS} hidden md:block`}>
            {webCap}
          </figcaption>
        ) : null}
        {mobileFig.length > 0 ? (
          <figcaption className={`${CAPTION_CLASS} md:hidden`}>
            {mobileFig}
          </figcaption>
        ) : null}
      </figure>
    );
  }

  const singleSrc = web ?? mobile ?? '';
  const singleCap = web == null ? mobileCap : webCap;
  return (
    <figure className={FIGURE_CLASS}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 스튜디오 상대 경로 미리보기 */}
      <img src={singleSrc} alt={altAttr} className={IMG_CLASS} />
      {singleCap.length > 0 ? (
        <figcaption className={CAPTION_CLASS}>{singleCap}</figcaption>
      ) : null}
    </figure>
  );
}

type ImageBlockDataShape = Readonly<Record<string, unknown>>;

function resolveAlt(data: ImageBlockDataShape): string {
  const legacy = typeof data.alt === 'string' ? data.alt.trim() : '';
  const webAlt = typeof data.webAlt === 'string' ? data.webAlt.trim() : '';
  const mobileAlt =
    typeof data.mobileAlt === 'string' ? data.mobileAlt.trim() : '';
  if (webAlt.length > 0) return webAlt;
  if (mobileAlt.length > 0) return mobileAlt;
  if (legacy.length > 0) return legacy;
  return '이미지';
}

function resolveCaptions(data: ImageBlockDataShape): {
  web: string;
  mobile: string;
} {
  const legacy = typeof data.caption === 'string' ? data.caption.trim() : '';
  const web =
    (typeof data.webCaption === 'string' ? data.webCaption.trim() : '') ||
    legacy;
  const mobile =
    (typeof data.mobileCaption === 'string' ? data.mobileCaption.trim() : '') ||
    legacy;
  return { web, mobile };
}

function LegacySrcFigure({
  legacySrc,
  alt,
  caption,
}: Readonly<{ legacySrc: string; alt: string; caption: string }>) {
  return (
    <figure className="mx-auto w-full max-w-full space-y-2.5 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- CMS URL */}
      <img
        src={legacySrc}
        alt={alt}
        className="mx-auto h-auto max-w-full rounded-lg"
      />
      {caption.length > 0 ? (
        <figcaption className="text-muted-foreground w-full text-center text-sm">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

function DualResponsiveFigure({
  web,
  mobile,
  alt,
  webCap,
  mobileCap,
}: Readonly<{
  web: string;
  mobile: string;
  alt: string;
  webCap: string;
  mobileCap: string;
}>) {
  const srcSet = `${mobile} 767w, ${web} 1920w`;
  const sizes = '(max-width: 767px) 100vw, min(100vw, 1920px)';
  const captionClass = 'block w-full text-center text-sm text-muted-foreground';
  const mobileFig = mobileCap.length > 0 ? mobileCap : webCap;
  return (
    <figure className="mx-auto w-full max-w-full space-y-2.5 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- CMS URL */}
      <img
        src={web}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        className="mx-auto h-auto max-w-full rounded-lg"
      />
      {webCap.length > 0 ? (
        <figcaption className={`${captionClass} hidden md:block`}>
          {webCap}
        </figcaption>
      ) : null}
      {mobileFig.length > 0 ? (
        <figcaption className={`${captionClass} md:hidden`}>
          {mobileFig}
        </figcaption>
      ) : null}
    </figure>
  );
}

function SingleUrlFigure({
  src,
  alt,
  caption,
}: Readonly<{ src: string; alt: string; caption: string }>) {
  return (
    <figure className="mx-auto w-full max-w-full space-y-2.5 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- CMS URL */}
      <img
        src={src}
        alt={alt}
        className="mx-auto h-auto max-w-full rounded-lg"
      />
      {caption.length > 0 ? (
        <figcaption className="text-muted-foreground w-full text-center text-sm">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function ImageServerView({ block }: ContentBlockViewProps) {
  const data: ImageBlockDataShape = (block.data ?? {}) as ImageBlockDataShape;
  const alt = resolveAlt(data);
  const { web: webCap, mobile: mobileCap } = resolveCaptions(data);

  const legacySrc = typeof data.src === 'string' ? data.src.trim() : '';
  if (legacySrc.length > 0) {
    const cap = webCap.length > 0 ? webCap : mobileCap;
    return <LegacySrcFigure legacySrc={legacySrc} alt={alt} caption={cap} />;
  }

  const web = resolveImageBlockWebUrl(block);
  const mobile = resolveImageBlockMobileUrl(block);
  if (web.length === 0 && mobile.length === 0) {
    return <div className="text-muted-foreground text-sm">이미지 없음</div>;
  }

  if (web.length > 0 && mobile.length > 0) {
    return (
      <DualResponsiveFigure
        web={web}
        mobile={mobile}
        alt={alt}
        webCap={webCap}
        mobileCap={mobileCap}
      />
    );
  }

  const single = web.length > 0 ? web : mobile;
  const singleCap = web.length > 0 ? webCap : mobileCap;
  return <SingleUrlFigure src={single} alt={alt} caption={singleCap} />;
}
