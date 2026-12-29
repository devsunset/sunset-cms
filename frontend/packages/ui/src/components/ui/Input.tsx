import * as React from 'react';

import { cn } from '../../lib/utils';

type InputProps = React.ComponentProps<'input'> & {
  /** 텍스트 계열 입력에서 값이 있을 때 우측 clear(×) 표시 */
  clearable?: boolean;
  /** 기본 라벨 대신 clear 버튼 접근성 문구 지정 */
  clearAriaLabel?: string;
  /** clear 클릭 후 추가 후처리 훅 */
  onClear?: () => void;
};

function canShowClearButton(type: string): boolean {
  return type === 'text' || type === 'search' || type === 'url' || type === 'tel' || type === 'email';
}

/** QA(button-input-audit): 과도한 길이 입력이 그대로 제출되지 않도록 타입별 기본 상한. 명시 maxLength가 우선. */
function defaultMaxLength(type: string): number | undefined {
  switch (type) {
    case 'email': return 254;
    case 'tel': return 30;
    case 'url': return 2048;
    case 'password': return 128;
    case 'text': return 1000;
    case 'search': return 500;
    default: return undefined;
  }
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', clearable = true, clearAriaLabel, onClear, onChange, value, disabled, readOnly, maxLength, ...props }, ref) => {
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    const isControlled = value != null;
    const [uncontrolledValue, setUncontrolledValue] = React.useState('');
    const setRefs = React.useCallback(
      (node: HTMLInputElement | null) => {
        innerRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
          return;
        }
        if (ref != null) {
          ref.current = node;
        }
      },
      [ref],
    );

    React.useEffect(() => {
      if (isControlled) return;
      const rawDefaultValue = props.defaultValue;
      if (typeof rawDefaultValue === 'string') {
        setUncontrolledValue(rawDefaultValue);
      }
    }, [isControlled, props.defaultValue]);

    const showClear =
      clearable &&
      !disabled &&
      !readOnly &&
      canShowClearButton(type) &&
      (isControlled ? typeof value === 'string' && value.length > 0 : uncontrolledValue.length > 0);

    const handleChange = React.useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!isControlled) {
          setUncontrolledValue(e.target.value);
        }
        onChange?.(e);
      },
      [isControlled, onChange],
    );

    const handleClear = React.useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        const input = innerRef.current;
        if (input == null) return;
        const valueSetter = Object.getOwnPropertyDescriptor(globalThis.HTMLInputElement.prototype, 'value')?.set;
        valueSetter?.call(input, '');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (!isControlled) {
          setUncontrolledValue('');
        }
        onClear?.();
        input.focus();
      },
      [isControlled, onClear],
    );

    return (
      <div className="relative">
        <input
          type={type}
          maxLength={maxLength ?? defaultMaxLength(type)}
          className={cn(
            'border-input bg-card placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-ring/25 flex h-8 w-full rounded-md border px-2.5 text-[13px] file:border-0 file:bg-transparent file:text-[13px] file:font-medium transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
            showClear ? 'pr-9' : null,
            className,
          )}
          ref={setRefs}
          onChange={handleChange}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          {...props}
        />
        {showClear ? (
          <button
            type="button"
            aria-label={clearAriaLabel ?? '입력값 지우기'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className={cn(
              'absolute right-1 top-1/2 -translate-y-1/2',
              'flex h-5 w-5 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400',
              'transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-600',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/70',
            )}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>
    );
  },
);
Input.displayName = 'Input';

export { Input };
