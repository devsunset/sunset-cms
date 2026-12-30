import Link from 'next/link';

import type { ListStyle } from '../../../lib/binding-params';
import { formatPublicDate } from '../../../lib/format-public-date';
import {
  localizedScreenHref,
  type ScreenLocale,
  screenText,
} from '../../../lib/locale';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import { buildPublishedContentListHref } from '../../../lib/published-content-href';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { ListPagination } from '../../shared/components/ListPagination';
import type { DefaultContentItem } from '../types/default-types';

const MENU_DESCRIPTIONS: Record<ScreenLocale, Record<string, string>> = {
  ko: {
    소개: 'SUNSET CMS의 기능과 이용 순서를 안내합니다.',
    공지사항: '운영 정책과 변경 사항을 게시합니다.',
    가이드: '로그인부터 발행까지 단계별 사용법입니다.',
    FAQ: '자주 묻는 질문과 답변을 모았습니다.',
    자료실: '서식과 운영 문서를 확인할 수 있습니다.',
  },
  en: {
    About: 'Learn what SUNSET CMS does and how to use it.',
    Notices: 'Policies and changes are posted here.',
    Guide: 'Step-by-step guidance from sign-in to publishing.',
    FAQ: 'Frequently asked questions and answers.',
    Resources: 'Forms and operating documents.',
  },
};

type ListProps = Readonly<{
  path: string;
  title: string;
  total: number;
  listError?: string;
  contents: readonly DefaultContentItem[];
  description?: string;
  eyebrow?: string;
  listStyle?: ListStyle;
  page?: number;
  pageSize?: number;
  showSearch?: boolean;
  /** 섹션 허브처럼 상위 히어로가 머리말을 대신할 때 목록 머리말을 숨긴다. */
  hideHeader?: boolean;
  locale?: ScreenLocale;
}>;

function categoryOf(item: DefaultContentItem, fallback: string): string {
  return item.category?.trim() ? item.category : fallback;
}

function ArticleRows({ path, title, contents, locale = 'ko' }: ListProps) {
  return (
    <ol>
      {contents.map((item) => {
        const date = formatPublicDate(item.publishedAt ?? item.createdAt);
        return (
          <li key={item.id} className="border-border border-b">
            <Link
              href={localizedScreenHref(
                buildPublishedContentListHref({
                  ...item,
                  siteNodePath: item.siteNodePath ?? path,
                }),
                locale,
              )}
              className="group flex items-start gap-5 py-6 sm:gap-8"
            >
              <span className="min-w-0 flex-1">
                <span className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
                  {categoryOf(item, title)}
                </span>
                <span
                  className="text-foreground mt-1.5 line-clamp-2 block text-xl leading-snug font-semibold tracking-tight break-keep group-hover:underline group-hover:underline-offset-4 sm:text-2xl"
                  title={item.title}
                >
                  {item.title}
                </span>
                {item.summary?.trim() ? (
                  <span className="text-muted-foreground mt-2 line-clamp-2 block max-w-3xl text-sm leading-relaxed break-keep sm:text-base">
                    {item.summary}
                  </span>
                ) : null}
                {date ? (
                  <span className="text-muted-foreground mt-3 block text-xs tabular-nums">
                    {date}
                  </span>
                ) : null}
              </span>
              {item.ogImage ? (
                // ogImage는 운영자 지정 주소라 next/image 도메인 제한을 받지 않는다.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.ogImage}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/3] w-24 shrink-0 rounded-lg object-cover sm:w-40"
                />
              ) : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** 게시판형: 번호·구분·제목·게시일 한 줄 행. 공지·자료실 같은 대형 사이트 게시판용. */
function BoardRows({
  path,
  title,
  total,
  contents,
  page = 0,
  pageSize = 20,
  locale = 'ko',
}: ListProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left">
        <thead>
          <tr className="border-border text-muted-foreground border-b text-xs font-semibold tracking-[0.08em] uppercase">
            <th scope="col" className="w-16 py-3 pr-4 font-semibold">
              {screenText(locale, '번호', 'No.')}
            </th>
            <th scope="col" className="w-28 py-3 pr-4 font-semibold">
              {screenText(locale, '구분', 'Category')}
            </th>
            <th scope="col" className="py-3 pr-4 font-semibold">
              {screenText(locale, '제목', 'Title')}
            </th>
            <th scope="col" className="w-28 py-3 text-right font-semibold">
              {screenText(locale, '게시일', 'Date')}
            </th>
          </tr>
        </thead>
        <tbody>
          {contents.map((item, index) => (
            <tr key={item.id} className="border-border border-b">
              <td className="text-muted-foreground py-1 pr-4 text-sm tabular-nums">
                {total - page * pageSize - index}
              </td>
              <td className="text-primary py-1 pr-4 text-xs font-semibold tracking-[0.08em] uppercase">
                {categoryOf(item, title)}
              </td>
              <td className="min-w-0 py-1 pr-4">
                <Link
                  href={localizedScreenHref(
                    buildPublishedContentListHref({
                      ...item,
                      siteNodePath: item.siteNodePath ?? path,
                    }),
                    locale,
                  )}
                  className="text-foreground inline-flex min-h-11 items-center text-[15px] font-medium break-keep hover:underline hover:underline-offset-4"
                  title={item.title}
                >
                  <span className="line-clamp-1">{item.title}</span>
                </Link>
              </td>
              <td className="text-muted-foreground py-1 text-right text-sm whitespace-nowrap tabular-nums">
                {formatPublicDate(item.publishedAt ?? item.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 카드형: 이미지·킥커·제목·요약 격자. 서비스·상품 소개 목록용. */
function CardGrid({ path, title, contents, locale = 'ko' }: ListProps) {
  return (
    <ol className="grid gap-x-8 gap-y-12 pt-8 sm:grid-cols-2 lg:grid-cols-3">
      {contents.map((item) => {
        const date = formatPublicDate(item.publishedAt ?? item.createdAt);
        return (
          <li key={item.id} className="min-w-0">
            <Link
              href={localizedScreenHref(
                buildPublishedContentListHref({
                  ...item,
                  siteNodePath: item.siteNodePath ?? path,
                }),
                locale,
              )}
              className="group block"
            >
              {item.ogImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.ogImage}
                  alt=""
                  loading="lazy"
                  className="aspect-[16/10] w-full rounded-xl object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex aspect-[16/10] w-full items-end rounded-xl bg-[hsl(var(--sunset-ink))] p-5"
                >
                  <span className="text-xs font-semibold tracking-[0.14em] text-[hsl(var(--sunset-amber))] uppercase">
                    {categoryOf(item, title)}
                  </span>
                </span>
              )}
              <span className="text-primary mt-5 block text-xs font-semibold tracking-[0.14em] uppercase">
                {categoryOf(item, title)}
              </span>
              <span
                className="text-foreground mt-1.5 line-clamp-2 block text-xl leading-snug font-semibold tracking-tight break-keep group-hover:underline group-hover:underline-offset-4"
                title={item.title}
              >
                {item.title}
              </span>
              {item.summary?.trim() ? (
                <span className="text-muted-foreground mt-2 line-clamp-2 block text-sm leading-relaxed break-keep">
                  {item.summary}
                </span>
              ) : null}
              {date ? (
                <span className="text-muted-foreground mt-3 block text-xs tabular-nums">
                  {date}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** 갤러리형: 이미지 중심 격자. 이미지가 없으면 제목 타일로 대신한다. */
function GalleryGrid({ path, title, contents, locale = 'ko' }: ListProps) {
  return (
    <ol className="grid grid-cols-2 gap-4 pt-8 lg:grid-cols-4">
      {contents.map((item) => (
        <li key={item.id} className="min-w-0">
          <Link
            href={localizedScreenHref(
              buildPublishedContentListHref({
                ...item,
                siteNodePath: item.siteNodePath ?? path,
              }),
              locale,
            )}
            className="group block"
          >
            {item.ogImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.ogImage}
                alt=""
                loading="lazy"
                className="aspect-square w-full rounded-xl object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="bg-muted flex aspect-square w-full items-end rounded-xl p-4"
              >
                <span className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
                  {categoryOf(item, title)}
                </span>
              </span>
            )}
            <span
              className="text-foreground mt-3 line-clamp-2 block text-[15px] leading-snug font-medium break-keep group-hover:underline group-hover:underline-offset-4"
              title={item.title}
            >
              {item.title}
            </span>
            <span className="text-muted-foreground mt-1 block text-xs tabular-nums">
              {formatPublicDate(item.publishedAt ?? item.createdAt)}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/**
 * 메뉴 목록 화면 공통 골격.
 * 목록 형태는 템플릿 키(BOARD/CARD_LIST/GALLERY_LIST)나
 * binding_params.listStyle로 고른다. 기본은 기사 행(article)이다.
 */
export function NodeContentsList(props: ListProps) {
  const {
    path,
    title,
    total,
    listError,
    contents,
    listStyle = 'article',
    page = 0,
    pageSize = 20,
    showSearch = true,
    hideHeader = false,
    locale = 'ko',
  } = props;
  const description =
    props.description ||
    Reflect.get(
      locale === 'en' ? MENU_DESCRIPTIONS.en : MENU_DESCRIPTIONS.ko,
      title.trim(),
    );
  const listNode = (() => {
    switch (listStyle) {
      case 'board':
        return <BoardRows {...props} />;
      case 'card':
        return <CardGrid {...props} />;
      case 'gallery':
        return <GalleryGrid {...props} />;
      default:
        return <ArticleRows {...props} />;
    }
  })();
  const emptyState =
    total > 0 ? (
      <div className="border-border border-b px-6 py-16 text-center">
        <p className="text-muted-foreground">
          {screenText(
            locale,
            `이 페이지에는 콘텐츠가 없습니다. 전체 ${total}건 중 다른 페이지를 확인하세요.`,
            `No contents on this page. Try another page (${total} total).`,
          )}
        </p>
        <ListPagination
          basePath={path}
          page={page}
          pageSize={pageSize}
          total={total}
          locale={locale}
        />
      </div>
    ) : (
      <div className="border-border border-b px-6 py-16 text-center">
        <p className="text-muted-foreground">
          {screenText(
            locale,
            '아직 게시된 콘텐츠가 없습니다.',
            'No published contents yet.',
          )}
        </p>
        <Link
          href={localizedScreenHref('/', locale)}
          className="border-input text-foreground hover:border-foreground mt-5 inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-medium transition-colors"
        >
          {screenText(locale, '홈으로 이동', 'Go to home')}
        </Link>
      </div>
    );
  const screenClassByStyle: Readonly<Record<string, string>> = {
    board: 'sunset-screen-board',
    card: 'sunset-screen-card-list',
    gallery: 'sunset-screen-gallery-list',
  };
  const screenClass =
    // eslint-disable-next-line security/detect-object-injection -- 목록 형태는 고정 유니온이다.
    screenClassByStyle[listStyle] ?? 'sunset-screen-list';
  return (
    <section className={`${screenClass} w-full`}>
      {hideHeader ? null : (
        <header>
          <Breadcrumb
            ariaLabel={screenText(locale, '현재 위치', 'Breadcrumb')}
            items={[
              {
                label: screenText(locale, '홈', 'Home'),
                href: localizedScreenHref('/', locale),
              },
              { label: title },
            ]}
          />
          {props.eyebrow ? (
            <p className="text-primary mt-4 text-xs font-semibold tracking-[0.14em] uppercase">
              {props.eyebrow}
            </p>
          ) : null}
          <h1 className="text-foreground mt-3 text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
            {title}
          </h1>
          {description ? (
            <p className="text-muted-foreground mt-3 max-w-2xl text-base leading-relaxed break-keep">
              {description}
            </p>
          ) : null}
        </header>
      )}

      <div
        className={`border-border flex items-center justify-between gap-4 border-b ${hideHeader ? '' : 'mt-8'}`}
      >
        <p className="text-foreground -mb-px inline-flex min-h-11 items-center border-b-2 border-[hsl(var(--sunset-amber))] text-[15px] font-semibold">
          {screenText(
            locale,
            `게시된 콘텐츠 ${total}건`,
            `${total} published contents`,
          )}
        </p>
        {showSearch ? (
          <Link
            href={localizedScreenHref(withPublicPathSuffix('/search'), locale)}
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 shrink-0 items-center text-[15px] transition-colors"
          >
            {screenText(locale, '통합검색', 'Search')}
          </Link>
        ) : null}
      </div>

      {listError ? (
        <p className="border-destructive bg-destructive/5 text-destructive mt-4 border-l-2 px-4 py-3 text-sm">
          {listError}
        </p>
      ) : null}

      {contents.length > 0 ? (
        <>
          {listNode}
          <ListPagination
            basePath={path}
            page={page}
            pageSize={pageSize}
            total={total}
            locale={locale}
          />
        </>
      ) : (
        emptyState
      )}
    </section>
  );
}
