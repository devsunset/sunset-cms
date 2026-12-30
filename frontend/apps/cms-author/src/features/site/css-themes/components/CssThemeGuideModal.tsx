'use client';

import { useState } from 'react';

import {
  buildCssThemeGuideMarkdown,
  buildSelectorKeyTemplate,
  CSS_SELECTOR_KEY_GROUPS,
  CSS_THEME_GUIDE_EXAMPLE,
  CSS_THEME_GUIDE_RULES,
} from '@/features/site/css-themes/lib/css-theme-guide';
import {
  buildKeyListTemplate,
  cssColorValue,
} from '@/features/site/css-themes/lib/css-theme-keys';
import type { CssThemeKeyDef } from '@/features/site/css-themes/types';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCopy } from '@/shared/components/UiIcons';

import { Button } from '@sunset/ui';

type Props = Readonly<{
  open: boolean;
  onClose: () => void;
  keyDefs: readonly CssThemeKeyDef[];
}>;

/** 작성 가이드 팝업: 규칙·예시·토큰/블록/영역/화면 키와 복사·다운로드. */
export function CssThemeGuideModal({ open, onClose, keyDefs }: Props) {
  const { push: pushToast } = useToast();
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ title: `${label}을(를) 복사했습니다.` });
    } catch {
      pushToast({
        title: '복사에 실패했습니다. 브라우저 권한을 확인하세요.',
        variant: 'warning',
      });
    }
  };

  const downloadGuide = () => {
    const blob = new Blob([buildCssThemeGuideMarkdown(keyDefs)], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'sunset-css-theme-guide.md';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const matches = (text: string) =>
    normalizedQuery.length === 0 ||
    text.toLowerCase().includes(normalizedQuery);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      innerClassName="w-[min(100vw-2rem,56rem)] max-w-[calc(100vw-2rem)]"
    >
      <AdminScrollableModalCard
        title="CSS 테마 작성 가이드"
        onClose={onClose}
        footer={
          <>
            <Button type="button" variant="outline" onClick={downloadGuide}>
              가이드 파일 다운로드
            </Button>
            <Button type="button" onClick={onClose}>
              닫기
            </Button>
          </>
        }
      >
        <p className="text-muted-foreground text-xs">
          토큰 변수와 블록·영역·화면 선택자 키를 명시했습니다. 키 옆 복사
          버튼으로 바로 복사할 수 있습니다.
        </p>
        <div className="space-y-5 pt-3">
          <section className="space-y-2">
            <h3 className="text-foreground text-sm font-semibold">작성 규칙</h3>
            <ul className="text-foreground list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
              {CSS_THEME_GUIDE_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <pre className="border-border bg-muted/60 text-foreground overflow-x-auto rounded-lg border p-3 font-mono text-xs leading-relaxed">
              {CSS_THEME_GUIDE_EXAMPLE}
            </pre>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void copy(CSS_THEME_GUIDE_EXAMPLE, '예시 CSS')}
              >
                예시 복사
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  void copy(buildKeyListTemplate(keyDefs), '토큰 키 템플릿')
                }
              >
                토큰 키 복사
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  void copy(buildSelectorKeyTemplate(), '컴포넌트 키 템플릿')
                }
              >
                컴포넌트 키 복사
              </Button>
            </div>
          </section>

          <label className="block space-y-1">
            <span className="text-muted-foreground text-xs font-semibold">
              키 검색
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="예: sunset-block-card, --sunset-amber, 헤더"
              className="border-input bg-card text-foreground placeholder:text-muted-foreground h-9 w-full rounded-md border px-3 text-sm"
            />
          </label>

          <section className="space-y-2">
            <h3 className="text-foreground text-sm font-semibold">
              토큰 키{' '}
              <span className="text-muted-foreground font-mono text-xs">
                --sunset-*
              </span>
            </h3>
            <p className="text-muted-foreground text-xs">
              :root에 선언하는 CSS 변수입니다. 브랜드 토큰은 --sunset-ink,
              --sunset-amber, --sunset-coral, --sunset-paper,
              --sunset-shadow이며 아래 전체 허용 키와 함께 씁니다.
            </p>
            <div className="border-border overflow-hidden rounded-lg border">
              {keyDefs
                .filter((def) =>
                  matches(`${def.key} ${def.label} ${def.group}`),
                )
                .map((def) => (
                  <div
                    key={def.key}
                    className="border-border flex items-center gap-3 border-b px-3 py-2 last:border-b-0"
                  >
                    <span
                      aria-hidden
                      className="border-border h-5 w-5 shrink-0 rounded border"
                      style={{ background: cssColorValue(def.defaultValue) }}
                    />
                    <code className="text-foreground w-52 shrink-0 truncate font-mono text-xs font-semibold">
                      {def.key}
                    </code>
                    <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                      {def.group} · {def.label} — {def.description}
                    </span>
                    <code className="text-muted-foreground hidden shrink-0 font-mono text-xs sm:block">
                      {def.defaultValue}
                    </code>
                    <button
                      type="button"
                      className="border-border bg-card text-foreground hover:bg-accent inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-xs font-semibold"
                      onClick={() => void copy(def.key, def.key)}
                      aria-label={`${def.key} 키 복사`}
                    >
                      <IconCopy className="h-3.5 w-3.5" />
                      복사
                    </button>
                  </div>
                ))}
            </div>
          </section>

          {CSS_SELECTOR_KEY_GROUPS.map((group) => (
            <section key={group.title} className="space-y-2">
              <h3 className="text-foreground text-sm font-semibold">
                {group.title}
              </h3>
              <p className="text-muted-foreground text-xs">{group.hint}</p>
              <div className="border-border overflow-hidden rounded-lg border">
                {group.keys
                  .filter((def) =>
                    matches(`${def.selector} ${def.label} ${def.description}`),
                  )
                  .map((def) => (
                    <div
                      key={def.selector}
                      className="border-border flex items-center gap-3 border-b px-3 py-2 last:border-b-0"
                    >
                      <code className="text-foreground w-64 shrink-0 truncate font-mono text-xs font-semibold">
                        {def.selector}
                      </code>
                      <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                        {def.label} — {def.description}
                      </span>
                      <button
                        type="button"
                        className="border-border bg-card text-foreground hover:bg-accent inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-xs font-semibold"
                        onClick={() => void copy(def.selector, def.selector)}
                        aria-label={`${def.selector} 키 복사`}
                      >
                        <IconCopy className="h-3.5 w-3.5" />
                        복사
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          ))}
        </div>
      </AdminScrollableModalCard>
    </ModalShell>
  );
}
