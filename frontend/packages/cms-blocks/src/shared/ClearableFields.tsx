'use client';

/**
 * 블록 편집기용 클리어 가능 필드.
 *
 * **레이아웃 원칙:** 텍스트와 X는 `absolute` + `padding-right`로 겹침을 피하지 않는다.
 * `ClearableBlockTextInput`은 `flex`로 입력과 버튼 열을 분리하고,
 * `ClearableBlockTextarea`는 `flex` + `items-start`로 X를 오른쪽에 둔다.
 * (스튜디오/모달/테마 공통 — 패딩 추정으로 반복 이슈 나지 않게 유지)
 */

import { cn, Input } from '@sunset/ui';

function ClearIconButton({
  ariaLabel,
  onClear,
  variant,
}: Readonly<{
  ariaLabel: string;
  onClear: () => void;
  variant: 'inlineInput' | 'inlineTextarea';
}>) {
  return (
    <button
      type="button"
      className={cn(
        'mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800',
        variant === 'inlineTextarea' && 'mt-1.5 self-start',
        variant === 'inlineInput' && 'my-0.5',
      )}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.preventDefault();
        onClear();
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
        <path d="M6 6l12 12" strokeLinecap="round" />
        <path d="M18 6L6 18" strokeLinecap="round" />
      </svg>
    </button>
  );
}

type ClearableBlockTextInputProps = Readonly<{
  value: string;
  onValueChange: (next: string) => void;
  placeholder?: string;
  clearLabel: string;
  inputClassName?: string;
}>;

export function ClearableBlockTextInput({
  value,
  onValueChange,
  placeholder,
  clearLabel,
  inputClassName,
}: ClearableBlockTextInputProps) {
  const hasValue = value.length > 0;
  return (
    <div className="flex min-h-10 w-full min-w-0 items-center gap-0 rounded-md border border-input bg-background shadow-sm">
      <Input
        clearable={false}
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
        }}
        placeholder={placeholder}
        className={cn(
          'h-10 min-w-0 flex-1 rounded-none border-0 bg-transparent px-3 py-2 shadow-none',
          'focus-visible:ring-2 focus-visible:ring-offset-0',
          inputClassName,
        )}
      />
      {hasValue ? (
        <ClearIconButton
          ariaLabel={clearLabel}
          variant="inlineInput"
          onClear={() => {
            onValueChange('');
          }}
        />
      ) : null}
    </div>
  );
}

type ClearableBlockTextareaProps = Readonly<{
  value: string;
  onValueChange: (next: string) => void;
  placeholder?: string;
  clearLabel: string;
  rows?: number;
  /** 포커스 링·테두리 톤(웹/모바일 카드와 맞출 때 사용) */
  textAreaClassName?: string;
}>;

export function ClearableBlockTextarea({
  value,
  onValueChange,
  placeholder,
  clearLabel,
  rows = 4,
  textAreaClassName,
}: ClearableBlockTextareaProps) {
  const hasValue = value.length > 0;
  return (
    <div className="flex w-full min-w-0 items-start gap-0 rounded-md border border-input bg-background shadow-sm">
      <textarea
        value={value}
        rows={rows}
        onChange={(e) => {
          onValueChange(e.target.value);
        }}
        placeholder={placeholder}
        className={cn(
          'min-h-[2.75rem] min-w-0 flex-1 resize-y rounded-none border-0 bg-transparent px-3 py-2 text-sm shadow-sm',
          'focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0',
          textAreaClassName,
        )}
      />
      {hasValue ? (
        <ClearIconButton
          ariaLabel={clearLabel}
          variant="inlineTextarea"
          onClear={() => {
            onValueChange('');
          }}
        />
      ) : null}
    </div>
  );
}
