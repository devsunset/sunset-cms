import type { HomeContentItem, HomeMenuItem } from '../types/home-types';

function getPublishApiOrigin() {
  const url = process.env.PUBLISH_API_URL;
  if (!url) {
    throw new Error('설정 오류: PUBLISH_API_URL 없음');
  }
  return url.replace(/\/$/, '');
}

type RawHomeContentItem = Omit<HomeContentItem, 'summary' | 'ogImage'> &
  Readonly<{ metadata?: Record<string, unknown> | null }>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function trimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** SEO 설명 → GEO AI 요약 → 본문 첫 블록 텍스트 순. URL 경로는 요약으로 쓰지 않는다. */
function extractSummary(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata)) return '';
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const seo = page && isRecord(page.seo) ? page.seo : undefined;
  const geo = page && isRecord(page.geo) ? page.geo : undefined;
  let picked =
    trimmedString(seo?.description) ||
    trimmedString(seo?.ogDescription) ||
    trimmedString(geo?.aiSummary);
  if (!picked && Array.isArray(metadata.blocks)) {
    for (const block of metadata.blocks) {
      if (!isRecord(block) || !isRecord(block.data)) continue;
      picked =
        trimmedString(block.data.text) ||
        trimmedString(block.data.html) ||
        trimmedString(block.data.caption);
      if (picked) break;
    }
  }
  const plain = picked
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
  return plain.length > 120 ? `${plain.slice(0, 120).trimEnd()}…` : plain;
}

/** og 소셜 이미지 → SEO ogImage 순. http(s)·루트 상대 경로만 허용한다. */
function extractOgImage(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata)) return '';
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const seo = page && isRecord(page.seo) ? page.seo : undefined;
  const social = page && isRecord(page.social) ? page.social : undefined;
  const og =
    social && isRecord(social.openGraph) ? social.openGraph : undefined;
  const candidate =
    trimmedString(og?.['og:image']) || trimmedString(seo?.ogImage);
  return /^(https?:\/\/|\/)/.test(candidate) ? candidate : '';
}

export async function getLatestContents(
  size = 6,
  locale: 'ko' | 'en' = 'ko',
): Promise<{ contents: HomeContentItem[]; error?: string }> {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents?page=0&size=${size}&locale=${locale}`,
      { next: { revalidate: 60 } },
    );
    const json = (await res.json()) as {
      success?: boolean;
      message?: string;
      data?: { items?: RawHomeContentItem[] } | RawHomeContentItem[];
    };

    if (!res.ok) {
      return {
        contents: [],
        error: json.message ?? `연결 실패 (${res.status})`,
      };
    }

    const data = json.data;
    const items = Array.isArray(data) ? data : (data?.items ?? []);
    return {
      contents: json.success
        ? items.map(({ metadata, ...item }) => ({
            ...item,
            summary: extractSummary(metadata),
            ogImage: extractOgImage(metadata),
          }))
        : [],
      error: json.success
        ? undefined
        : (json.message ?? '목록을 불러올 수 없습니다.'),
    };
  } catch (e) {
    return {
      contents: [],
      error: e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
    };
  }
}

/**
 * 공개 상단 메뉴 실데이터. 홈 빠른 메뉴 타일이 운영자가 바꾼 메뉴명·경로를
 * 그대로 따라가게 한다. 실패하면 빈 배열을 돌려 화면이 기본 구성으로 폴백한다.
 */
export async function getHomeMenus(
  locale: 'ko' | 'en' = 'ko',
): Promise<HomeMenuItem[]> {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents/modules/tree`,
      { next: { revalidate: 60 } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      success?: boolean;
      data?: Array<HomeMenuItem & { parentId?: number | null }>;
    };
    if (!json.success || !Array.isArray(json.data)) return [];
    const root = json.data.find((node) => node.parentId == null);
    const topLevel = root
      ? json.data.filter((node) => node.parentId === root.id)
      : json.data.filter(
          (node) =>
            !node.path
              .trim()
              .replace(/^\/+|\/+$/g, '')
              .includes('/'),
        );
    const seen = new Set<string>();
    return topLevel
      .filter((menu) => {
        const key = menu.path.trim().replace(/^\/+|\/+$/g, '');
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((menu) => {
        const localized =
          menu.nameI18n && Object.hasOwn(menu.nameI18n, locale)
            ? Reflect.get(menu.nameI18n, locale)
            : undefined;
        return {
          ...menu,
          name:
            typeof localized === 'string' && localized.trim()
              ? localized.trim()
              : menu.name,
        };
      });
  } catch {
    return [];
  }
}
