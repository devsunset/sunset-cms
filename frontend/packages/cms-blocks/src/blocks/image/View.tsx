import type { BlockRootProps, ContentBlockViewProps } from '../../manifest';
import { blockRootAttrs } from '../../publish/block-root';
import {
  resolveImageBlockMobileUrl,
  resolveImageBlockWebUrl,
  resolveStoredAssetUrl,
} from '../../publish/publish-asset-urls';
import { studioAuthorOriginalUrl } from '../../shared/author-asset-urls';
import type { BlockViewProps, ImageBlockData } from '../../types';
import { safeMediaUrl } from '../simple/definitions';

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

export function ImageBlockView({
  data,
  rootProps,
}: BlockViewProps<ImageBlockData>) {
  const web = previewSrc(data, 'web');
  const mobile = previewSrc(data, 'mobile');
  const webCap = data.webCaption.trim();
  const mobileCap = data.mobileCaption.trim();
  const webAltTrimmed = data.webAlt.trim();
  const mobileAltTrimmed = data.mobileAlt.trim();
  const altAttr = webAltTrimmed.length > 0 ? webAltTrimmed : mobileAltTrimmed;
  const mobileAltAttr =
    mobileAltTrimmed.length > 0 ? mobileAltTrimmed : webAltTrimmed;

  if (web == null && mobile == null) {
    return (
      <div {...blockRootAttrs(rootProps, PLACEHOLDER_CLASS)}>
        이미지 자산을 지정하세요
      </div>
    );
  }

  if (web != null && mobile != null) {
    const mobileFig = mobileCap.length > 0 ? mobileCap : webCap;
    return (
      <figure {...blockRootAttrs(rootProps, FIGURE_CLASS)}>
        {/* alt가 화면별로 달라야 하므로 picture 대신 브레이크포인트별 img를 쓴다(공개와 동일). */}
        {/* eslint-disable-next-line @next/next/no-img-element -- 스튜디오 상대 경로 미리보기 */}
        <img
          src={mobile}
          alt={mobileAltAttr}
          className={`${IMG_CLASS} md:hidden`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- 스튜디오 상대 경로 미리보기 */}
        <img
          src={web}
          alt={altAttr}
          className={`${IMG_CLASS} hidden md:block`}
        />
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
    <figure {...blockRootAttrs(rootProps, FIGURE_CLASS)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 스튜디오 상대 경로 미리보기 */}
      <img src={singleSrc} alt={altAttr} className={IMG_CLASS} />
      {singleCap.length > 0 ? (
        <figcaption className={CAPTION_CLASS}>{singleCap}</figcaption>
      ) : null}
    </figure>
  );
}

type ImageBlockDataShape = Readonly<Record<string, unknown>>;

function resolveAlts(data: ImageBlockDataShape): {
  web: string;
  mobile: string;
} {
  const legacy = typeof data.alt === 'string' ? data.alt.trim() : '';
  const webAlt = typeof data.webAlt === 'string' ? data.webAlt.trim() : '';
  const mobileAlt =
    typeof data.mobileAlt === 'string' ? data.mobileAlt.trim() : '';
  return {
    web: webAlt || mobileAlt || legacy || '이미지',
    mobile: mobileAlt || webAlt || legacy || '이미지',
  };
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
  rootProps,
}: Readonly<{
  legacySrc: string;
  alt: string;
  caption: string;
  rootProps?: BlockRootProps;
}>) {
  return (
    <figure
      {...blockRootAttrs(
        rootProps,
        'mx-auto w-full max-w-full space-y-2.5 text-center',
      )}
    >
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
  webAlt,
  mobileAlt,
  webCap,
  mobileCap,
  rootProps,
}: Readonly<{
  web: string;
  mobile: string;
  webAlt: string;
  mobileAlt: string;
  webCap: string;
  mobileCap: string;
  rootProps?: BlockRootProps;
}>) {
  const captionClass = 'block w-full text-center text-sm text-muted-foreground';
  const mobileFig = mobileCap.length > 0 ? mobileCap : webCap;
  // srcSet 밀도 선택은 데스크톱에서 모바일 이미지를 고를 수 있어, 편집 미리보기와
  // 같은 767px 브레이크포인트로 결정적으로 나눈다. alt도 표시 이미지 기준으로 맞춘다.
  return (
    <figure
      {...blockRootAttrs(
        rootProps,
        'mx-auto w-full max-w-full space-y-2.5 text-center',
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- CMS URL */}
      <img
        src={mobile}
        alt={mobileAlt}
        className="mx-auto h-auto max-w-full rounded-lg md:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- CMS URL */}
      <img
        src={web}
        alt={webAlt}
        className="mx-auto hidden h-auto max-w-full rounded-lg md:block"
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
  rootProps,
}: Readonly<{
  src: string;
  alt: string;
  caption: string;
  rootProps?: BlockRootProps;
}>) {
  return (
    <figure
      {...blockRootAttrs(
        rootProps,
        'mx-auto w-full max-w-full space-y-2.5 text-center',
      )}
    >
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

export function ImageServerView({ block, rootProps }: ContentBlockViewProps) {
  const data: ImageBlockDataShape = (block.data ?? {}) as ImageBlockDataShape;
  const alts = resolveAlts(data);
  const alt = alts.web;
  const { web: webCap, mobile: mobileCap } = resolveCaptions(data);

  const safeLegacySrc =
    typeof data.src === 'string' ? safeMediaUrl(data.src) : null;
  const legacySrc =
    safeLegacySrc == null ? null : resolveStoredAssetUrl(safeLegacySrc);
  if (legacySrc != null) {
    const cap = webCap.length > 0 ? webCap : mobileCap;
    return (
      <LegacySrcFigure
        legacySrc={legacySrc}
        alt={alt}
        caption={cap}
        rootProps={rootProps}
      />
    );
  }

  const web = resolveImageBlockWebUrl(block);
  const mobile = resolveImageBlockMobileUrl(block);
  if (web.length === 0 && mobile.length === 0) {
    return (
      <div {...blockRootAttrs(rootProps, 'text-muted-foreground text-sm')}>
        이미지 없음
      </div>
    );
  }

  if (web.length > 0 && mobile.length > 0) {
    return (
      <DualResponsiveFigure
        web={web}
        mobile={mobile}
        webAlt={alts.web}
        mobileAlt={alts.mobile}
        webCap={webCap}
        mobileCap={mobileCap}
        rootProps={rootProps}
      />
    );
  }

  const single = web.length > 0 ? web : mobile;
  const singleCap = web.length > 0 ? webCap : mobileCap;
  const singleAlt = web.length > 0 ? alts.web : alts.mobile;
  return (
    <SingleUrlFigure
      src={single}
      alt={singleAlt}
      caption={singleCap}
      rootProps={rootProps}
    />
  );
}
