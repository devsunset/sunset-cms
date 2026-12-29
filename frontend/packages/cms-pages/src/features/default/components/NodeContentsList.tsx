import Link from 'next/link';

import { buildPathPrefixContentHref } from '../../../lib/build-path-prefix-content-href';
import { formatPublicDate } from '../../../lib/format-public-date';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import type { DefaultContentItem } from '../types/default.types';

const MENU_DESCRIPTIONS: Record<string, string> = {
  소개: 'SUNSET CMS의 기능과 이용 순서를 안내합니다.',
  공지사항: '운영 정책과 변경 사항을 게시합니다.',
  가이드: '로그인부터 발행까지 단계별 사용법입니다.',
  FAQ: '자주 묻는 질문과 답변을 모았습니다.',
  자료실: '서식과 운영 문서를 확인할 수 있습니다.',
};

/**
 * 메뉴 목록 화면 공통 골격(소개·공지사항·가이드·FAQ·자료실·기본).
 * 컴팩트한 머리말 아래 공통 기사 행(킥커·제목·요약·날짜)을 나열하고,
 * ogImage가 있을 때만 썸네일을 붙인다. 번호·화살표 장식은 쓰지 않는다.
 */
export function NodeContentsList({
  path,
  title,
  total,
  listError,
  contents,
}: Readonly<{
  path: string;
  title: string;
  total: number;
  listError?: string;
  contents: readonly DefaultContentItem[];
}>) {
  const description = MENU_DESCRIPTIONS[title.trim()];
  return (
    <section className="w-full">
      <header className="pt-2 sm:pt-4">
        <nav
          aria-label="현재 위치"
          className="text-muted-foreground flex items-center gap-1.5 text-sm"
        >
          <Link
            href="/"
            className="hover:text-foreground inline-flex min-h-11 shrink-0 items-center transition-colors"
          >
            홈
          </Link>
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="text-foreground min-w-0 truncate font-medium"
          >
            {title}
          </span>
        </nav>
        <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="text-muted-foreground mt-3 max-w-2xl text-base leading-relaxed break-keep">
            {description}
          </p>
        ) : null}
      </header>

      <div className="border-border mt-8 flex items-center justify-between gap-4 border-b">
        <p className="text-foreground -mb-px inline-flex min-h-11 items-center border-b-2 border-[hsl(var(--sunset-amber))] text-[15px] font-semibold">
          게시된 콘텐츠 {total}건
        </p>
        <Link
          href={withPublicPathSuffix('/search')}
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 shrink-0 items-center text-[15px] transition-colors"
        >
          통합검색
        </Link>
      </div>

      {listError ? (
        <p className="border-destructive bg-destructive/5 text-destructive mt-4 border-l-2 px-4 py-3 text-sm">
          {listError}
        </p>
      ) : null}

      {contents.length > 0 ? (
        <ol>
          {contents.map((item) => {
            const date = formatPublicDate(item.publishedAt ?? item.createdAt);
            return (
              <li key={item.id} className="border-border border-b">
                <Link
                  href={buildPathPrefixContentHref(path, item.slug)}
                  className="group flex items-start gap-5 py-6 sm:gap-8"
                >
                  <span className="min-w-0 flex-1">
                    <span className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
                      {item.category?.trim() ? item.category : title}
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
      ) : (
        <div className="border-border border-b px-6 py-16 text-center">
          <p className="text-muted-foreground">
            아직 게시된 콘텐츠가 없습니다.
          </p>
          <Link
            href="/"
            className="border-input text-foreground hover:border-foreground mt-5 inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-medium transition-colors"
          >
            홈으로 이동
          </Link>
        </div>
      )}
    </section>
  );
}
