'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

import { cn } from '../../lib/utils';

/**
 * 네이티브 select 요소 대체 공용 Select.
 *
 * 기존 사용처 API를 그대로 받는다:
 * - `value` / `defaultValue` (string | number), `disabled`, `className`, `id`, `name`,
 *   `required`, `title`, `aria-label`, `data-*`
 * - 자식은 option / optgroup 요소 그대로 (fragment·조건부·map 포함 파싱)
 * - `onChange`는 `e.target.value` / `e.target.name` 형태의 합성 이벤트를 받으므로
 *   기존 `(e) => setX(e.target.value)` 핸들러와 react-hook-form `register()` 스프레드
 *   (name·onChange·onBlur·ref)가 그대로 동작한다. 값만 받고 싶으면 `onValueChange`.
 * - 폼 제출용 값은 `name`이 있을 때 hidden input으로 유지한다.
 *
 * 접근성: combobox + listbox 패턴. ↑↓ 이동, Enter/Space 선택, Esc 닫기,
 * Home/End, PageUp/PageDown, 타이핑 검색(typeahead). 팝업은 포털로 맨 앞(z-[130])에
 * 뜨고 뷰포트 안에 들어오도록 위/아래 방향과 위치를 조정한다.
 * 높이·테두리·배경·포커스 링은 Input과 동일 토큰(h-10, border-input, bg-background).
 */

export type SelectChangeEvent = {
  type: 'change';
  target: { name?: string; value: string; type: 'select-one' };
  currentTarget: { name?: string; value: string; type: 'select-one' };
  preventDefault: () => void;
  stopPropagation: () => void;
};

export type SelectProps = Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'onChange' | 'value' | 'defaultValue' | 'children' | 'size' | 'multiple'
> & {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: SelectChangeEvent) => void;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  children?: React.ReactNode;
};

type ParsedOption = {
  kind: 'option';
  value: string;
  label: string;
  disabled: boolean;
  hidden: boolean;
};

type ParsedGroup = {
  kind: 'group';
  label: string;
  disabled: boolean;
  options: ParsedOption[];
};

type ParsedNode = ParsedOption | ParsedGroup;

function textOf(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) {
    return textOf((node.props as { children?: React.ReactNode }).children);
  }
  return '';
}

function parseOption(
  element: React.ReactElement,
  groupDisabled: boolean,
): ParsedOption {
  const props = element.props as {
    value?: string | number;
    label?: string;
    disabled?: boolean;
    hidden?: boolean;
    children?: React.ReactNode;
  };
  const label = props.label ?? textOf(props.children).trim();
  return {
    kind: 'option',
    value: props.value == null ? label : String(props.value),
    label,
    disabled: groupDisabled || props.disabled === true,
    hidden: props.hidden === true,
  };
}

function parseChildren(children: React.ReactNode): ParsedNode[] {
  const nodes: ParsedNode[] = [];
  const walk = (node: React.ReactNode): void => {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === React.Fragment) {
        walk((child.props as { children?: React.ReactNode }).children);
        return;
      }
      if (child.type === 'option') {
        nodes.push(parseOption(child, false));
        return;
      }
      if (child.type === 'optgroup') {
        const props = child.props as {
          label?: string;
          disabled?: boolean;
          children?: React.ReactNode;
        };
        const options: ParsedOption[] = [];
        React.Children.forEach(props.children, (grandchild) => {
          if (
            React.isValidElement(grandchild) &&
            grandchild.type === 'option'
          ) {
            options.push(parseOption(grandchild, props.disabled === true));
          }
        });
        nodes.push({
          kind: 'group',
          label: props.label ?? '',
          disabled: props.disabled === true,
          options,
        });
      }
    });
  };
  walk(children);
  return nodes;
}

function flattenOptions(nodes: ParsedNode[]): ParsedOption[] {
  return nodes.flatMap((node) =>
    node.kind === 'option' ? [node] : node.options,
  );
}

type PopupPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

const POPUP_GAP = 4;
const VIEWPORT_EDGE = 8;
const POPUP_MAX_HEIGHT = 320;

function measurePopup(
  button: HTMLButtonElement,
  optionCount: number,
): PopupPosition {
  const rect = button.getBoundingClientRect();
  const viewportWidth = globalThis.innerWidth;
  const viewportHeight = globalThis.innerHeight;
  const width = Math.min(
    Math.max(rect.width, 128),
    viewportWidth - VIEWPORT_EDGE * 2,
  );
  const left = Math.min(
    Math.max(rect.left, VIEWPORT_EDGE),
    Math.max(VIEWPORT_EDGE, viewportWidth - VIEWPORT_EDGE - width),
  );
  const estimatedHeight = Math.min(POPUP_MAX_HEIGHT, optionCount * 36 + 8);
  const spaceBelow = viewportHeight - rect.bottom - POPUP_GAP - VIEWPORT_EDGE;
  const spaceAbove = rect.top - POPUP_GAP - VIEWPORT_EDGE;
  if (
    spaceBelow >= Math.min(estimatedHeight, 160) ||
    spaceBelow >= spaceAbove
  ) {
    return {
      top: rect.bottom + POPUP_GAP,
      left,
      width,
      maxHeight: Math.max(96, Math.min(POPUP_MAX_HEIGHT, spaceBelow)),
    };
  }
  const maxHeight = Math.max(96, Math.min(POPUP_MAX_HEIGHT, spaceAbove));
  return {
    top: Math.max(
      VIEWPORT_EDGE,
      rect.top - POPUP_GAP - Math.min(estimatedHeight, maxHeight),
    ),
    left,
    width,
    maxHeight,
  };
}

const Select = React.forwardRef<HTMLInputElement, SelectProps>(
  (
    {
      className,
      value,
      defaultValue,
      onChange,
      onValueChange,
      onBlur,
      onFocus,
      disabled = false,
      required = false,
      name,
      id,
      title,
      placeholder,
      children,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      'aria-invalid': ariaInvalid,
      autoFocus,
      form,
      autoComplete: _autoComplete,
      ...rest
    },
    ref,
  ) => {
    const nodes = React.useMemo(() => parseChildren(children), [children]);
    const options = React.useMemo(() => flattenOptions(nodes), [nodes]);

    const isControlled = value != null;
    const [uncontrolledValue, setUncontrolledValue] = React.useState<string>(
      () => (defaultValue == null ? '' : String(defaultValue)),
    );
    const currentValue = isControlled ? String(value) : uncontrolledValue;

    const [open, setOpen] = React.useState(false);
    const [derivedLabel, setDerivedLabel] = React.useState<string | undefined>(
      undefined,
    );
    const [activeIndex, setActiveIndex] = React.useState(-1);
    const [position, setPosition] = React.useState<PopupPosition | null>(null);
    const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(
      null,
    );

    const buttonRef = React.useRef<HTMLButtonElement | null>(null);
    const listboxRef = React.useRef<HTMLDivElement | null>(null);
    const hiddenRef = React.useRef<HTMLInputElement | null>(null);
    const typeaheadRef = React.useRef<{ buffer: string; at: number }>({
      buffer: '',
      at: 0,
    });

    const reactId = React.useId().replaceAll(':', '');
    const listboxId = `select-listbox-${reactId}`;
    const optionId = (index: number) => `select-option-${reactId}-${index}`;

    const selectedIndex = options.findIndex(
      (option) => option.value === currentValue,
    );
    const selectedOption =
      selectedIndex >= 0 ? options.at(selectedIndex) : undefined;

    const setHiddenRef = React.useCallback(
      (node: HTMLInputElement | null) => {
        hiddenRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref != null) {
          ref.current = node;
        }
      },
      [ref],
    );

    /**
     * react-hook-form register()는 reset/setValue 시 ref(hidden input)의 value를
     * 직접 바꾼다. 비제어 모드에서는 포커스/열기/렌더 시점에 그 값을 표시값에 동기화한다.
     */
    const syncFromHiddenInput = React.useCallback(() => {
      if (isControlled) return;
      const hidden = hiddenRef.current;
      if (hidden != null && hidden.value !== uncontrolledValue) {
        setUncontrolledValue(hidden.value);
      }
    }, [isControlled, uncontrolledValue]);

    React.useEffect(() => {
      syncFromHiddenInput();
    });

    /**
     * aria-label이 없으면 감싼 <label>의 앞부분 텍스트(또는 htmlFor 라벨)를
     * 접근성 이름으로 쓴다. 네이티브 select와 달리 button은 라벨 연결만으로
     * 이름이 되지 않기 때문이다.
     */
    React.useEffect(() => {
      if (ariaLabel != null || ariaLabelledBy != null) return;
      const button = buttonRef.current;
      if (button == null) return;
      let text = '';
      const wrappingLabel = button.closest('label');
      if (wrappingLabel != null) {
        let node: Node = button;
        while (node !== wrappingLabel && node.parentNode != null) {
          let sibling = node.previousSibling;
          while (sibling != null) {
            text = `${sibling.textContent ?? ''} ${text}`;
            sibling = sibling.previousSibling;
          }
          node = node.parentNode;
        }
      } else if (id != null) {
        const linked = document.querySelector(`label[for="${CSS.escape(id)}"]`);
        text = linked?.textContent ?? '';
      }
      const cleaned = text.replaceAll('*', '').replace(/\s+/g, ' ').trim();
      if (cleaned.length > 0) {
        setDerivedLabel(cleaned);
      }
    }, [ariaLabel, ariaLabelledBy, id]);

    const emitChange = React.useCallback(
      (nextValue: string) => {
        if (!isControlled) {
          setUncontrolledValue(nextValue);
        }
        if (hiddenRef.current != null) {
          hiddenRef.current.value = nextValue;
        }
        const target = { name, value: nextValue, type: 'select-one' as const };
        onChange?.({
          type: 'change',
          target,
          currentTarget: target,
          preventDefault: () => undefined,
          stopPropagation: () => undefined,
        });
        onValueChange?.(nextValue);
      },
      [isControlled, name, onChange, onValueChange],
    );

    const firstEnabledIndex = React.useCallback(
      (from: number, step: 1 | -1): number => {
        let index = from;
        while (index >= 0 && index < options.length) {
          const candidate = options.at(index);
          if (candidate != null && !candidate.disabled && !candidate.hidden)
            return index;
          index += step;
        }
        return -1;
      },
      [options],
    );

    const openPopup = React.useCallback(
      (initialActive: number) => {
        if (disabled) return;
        syncFromHiddenInput();
        const button = buttonRef.current;
        if (button != null) {
          setPosition(measurePopup(button, options.length));
          // showModal() top-layer dialog 안에서는 body 포털이 가려지므로 dialog 안으로 넣는다.
          setPortalTarget(button.closest('dialog') ?? document.body);
        }
        setActiveIndex(initialActive);
        setOpen(true);
      },
      [disabled, options.length, syncFromHiddenInput],
    );

    const closePopup = React.useCallback(() => {
      setOpen(false);
      setActiveIndex(-1);
    }, []);

    const selectAt = React.useCallback(
      (index: number) => {
        const option = options.at(index);
        if (option == null || option.disabled || option.hidden) return;
        if (option.value !== currentValue) {
          emitChange(option.value);
        }
        closePopup();
        buttonRef.current?.focus();
      },
      [closePopup, currentValue, emitChange, options],
    );

    // 열린 동안 스크롤·리사이즈 시 위치 재계산, 바깥 클릭 시 닫기
    React.useEffect(() => {
      if (!open) return undefined;
      const reposition = () => {
        const button = buttonRef.current;
        if (button != null) setPosition(measurePopup(button, options.length));
      };
      const onPointerDown = (event: PointerEvent) => {
        const target = event.target as Node;
        if (buttonRef.current?.contains(target)) return;
        if (listboxRef.current?.contains(target)) return;
        closePopup();
      };
      globalThis.addEventListener('resize', reposition);
      globalThis.addEventListener('scroll', reposition, true);
      document.addEventListener('pointerdown', onPointerDown, true);
      return () => {
        globalThis.removeEventListener('resize', reposition);
        globalThis.removeEventListener('scroll', reposition, true);
        document.removeEventListener('pointerdown', onPointerDown, true);
      };
    }, [closePopup, open, options.length]);

    // 활성 옵션이 팝업 스크롤 영역 안에 보이도록
    React.useEffect(() => {
      if (!open || activeIndex < 0) return;
      const activeElement = document.getElementById(optionId(activeIndex));
      if (typeof activeElement?.scrollIntoView === 'function') {
        activeElement.scrollIntoView({ block: 'nearest' });
      }
      // optionId는 reactId 기반 고정값
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeIndex, open]);

    const moveActive = React.useCallback(
      (step: number) => {
        setActiveIndex((previous) => {
          let start = previous;
          if (previous < 0) {
            start = step > 0 ? -1 : options.length;
          }
          let index = Math.min(Math.max(start + step, 0), options.length - 1);
          while (
            (index >= 0 &&
              index < options.length &&
              options.at(index)?.disabled === true) ||
            options.at(index)?.hidden === true
          ) {
            index += step > 0 ? 1 : -1;
          }
          return index >= 0 && index < options.length ? index : previous;
        });
      },
      [options],
    );

    const typeahead = React.useCallback(
      (char: string): number => {
        if (options.length === 0) return -1;
        const now = Date.now();
        const state = typeaheadRef.current;
        state.buffer = now - state.at > 600 ? char : state.buffer + char;
        state.at = now;
        const query = state.buffer.toLowerCase();
        const startFrom = open ? activeIndex : selectedIndex;
        for (let offset = 1; offset <= options.length; offset += 1) {
          const index = (startFrom + offset) % options.length;
          const option = options.at(index);
          if (
            option != null &&
            !option.disabled &&
            !option.hidden &&
            option.label.toLowerCase().startsWith(query)
          ) {
            return index;
          }
        }
        return -1;
      },
      [activeIndex, open, options, selectedIndex],
    );

    const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          if (open) {
            moveActive(1);
          } else if (event.altKey) {
            openPopup(
              selectedIndex >= 0 ? selectedIndex : firstEnabledIndex(0, 1),
            );
          } else {
            // 닫힌 상태의 방향키는 네이티브 select처럼 값을 바로 바꾼다.
            const next = firstEnabledIndex(selectedIndex + 1, 1);
            if (next >= 0) emitChange(options.at(next)?.value ?? currentValue);
          }
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          if (open) {
            moveActive(-1);
          } else if (event.altKey) {
            openPopup(
              selectedIndex >= 0
                ? selectedIndex
                : firstEnabledIndex(options.length - 1, -1),
            );
          } else {
            const next = firstEnabledIndex(selectedIndex - 1, -1);
            if (next >= 0) emitChange(options.at(next)?.value ?? currentValue);
          }
          break;
        }
        case 'Enter':
        case ' ': {
          event.preventDefault();
          if (open) {
            if (activeIndex >= 0) selectAt(activeIndex);
          } else {
            openPopup(
              selectedIndex >= 0 ? selectedIndex : firstEnabledIndex(0, 1),
            );
          }
          break;
        }
        case 'Escape': {
          if (open) {
            event.preventDefault();
            event.stopPropagation();
            closePopup();
          }
          break;
        }
        case 'Home': {
          event.preventDefault();
          const index = firstEnabledIndex(0, 1);
          if (open) {
            setActiveIndex(index);
          } else if (index >= 0) {
            emitChange(options.at(index)?.value ?? currentValue);
          }
          break;
        }
        case 'End': {
          event.preventDefault();
          const index = firstEnabledIndex(options.length - 1, -1);
          if (open) {
            setActiveIndex(index);
          } else if (index >= 0) {
            emitChange(options.at(index)?.value ?? currentValue);
          }
          break;
        }
        case 'PageDown':
        case 'PageUp': {
          if (!open) break;
          event.preventDefault();
          moveActive(event.key === 'PageDown' ? 10 : -10);
          break;
        }
        case 'Tab': {
          if (open) closePopup();
          break;
        }
        default: {
          if (
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
          ) {
            const index = typeahead(event.key);
            if (index >= 0) {
              event.preventDefault();
              if (open) {
                setActiveIndex(index);
              } else {
                emitChange(options.at(index)?.value ?? currentValue);
              }
            }
          }
        }
      }
    };

    const handleBlur = (event: React.FocusEvent<HTMLButtonElement>) => {
      if (open) closePopup();
      if (onBlur != null) {
        // react-hook-form register의 onBlur는 e.target.name을 읽는다.
        const target = {
          name,
          value: currentValue,
          type: 'select-one' as const,
        };
        (onBlur as (e: unknown) => void)({
          ...event,
          target,
          currentTarget: target,
        });
      }
    };

    const displayLabel = selectedOption?.label;
    const showPlaceholder = displayLabel == null || displayLabel === '';

    let flatIndex = -1;
    const renderOption = (option: ParsedOption) => {
      flatIndex += 1;
      const index = flatIndex;
      if (option.hidden) return null;
      const isSelected = option.value === currentValue;
      const isActive = index === activeIndex;
      return (
        <div
          key={`${option.value}-${index}`}
          id={optionId(index)}
          role="option"
          aria-selected={isSelected}
          aria-disabled={option.disabled || undefined}
          data-value={option.value}
          className={cn(
            'flex min-h-9 cursor-pointer items-center gap-2 px-3 py-1.5 text-sm text-slate-900',
            isActive && 'bg-slate-100',
            isSelected && 'font-semibold text-slate-900',
            option.disabled && 'cursor-not-allowed text-slate-400',
          )}
          onMouseEnter={() => {
            if (!option.disabled) setActiveIndex(index);
          }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => selectAt(index)}
        >
          <span className="min-w-0 flex-1 truncate" title={option.label}>
            {option.label}
          </span>
          {isSelected ? (
            <Check className="h-4 w-4 shrink-0 text-slate-700" aria-hidden />
          ) : null}
        </div>
      );
    };

    return (
      <>
        <button
          type="button"
          ref={buttonRef}
          id={id}
          title={title}
          disabled={disabled}
          autoFocus={autoFocus}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={
            open && activeIndex >= 0 ? optionId(activeIndex) : undefined
          }
          aria-label={ariaLabel ?? derivedLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          aria-required={required || undefined}
          data-value={currentValue}
          className={cn(
            'border-input bg-card ring-offset-background flex h-10 max-w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium text-slate-900 shadow-[inset_0_1px_2px_hsl(var(--sunset-shadow)/0.06)] transition-colors',
            'focus-visible:ring-ring hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
            'disabled:cursor-not-allowed disabled:opacity-50',
            open && 'ring-ring ring-2 ring-offset-2',
            className,
          )}
          {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
          onClick={() => {
            if (open) {
              closePopup();
            } else {
              openPopup(
                selectedIndex >= 0 ? selectedIndex : firstEnabledIndex(0, 1),
              );
            }
          }}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onFocus={
            onFocus as React.FocusEventHandler<HTMLButtonElement> | undefined
          }
        >
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              showPlaceholder && 'text-muted-foreground',
            )}
            title={
              title ??
              ((showPlaceholder
                ? (placeholder ?? displayLabel)
                : displayLabel) ||
                undefined)
            }
          >
            {showPlaceholder
              ? (placeholder ?? displayLabel ?? '')
              : displayLabel}
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-slate-500 transition-transform',
              open && 'rotate-180',
            )}
            aria-hidden
          />
        </button>
        {name != null || required ? (
          <input
            ref={setHiddenRef}
            type="text"
            autoComplete="off"
            className="sr-only"
            name={name}
            form={form}
            value={currentValue}
            required={required}
            disabled={disabled}
            aria-hidden="true"
            tabIndex={-1}
            onInvalid={() => buttonRef.current?.focus()}
            onChange={() => undefined}
          />
        ) : null}
        {open && position != null && portalTarget != null
          ? createPortal(
              <div
                ref={listboxRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel ?? derivedLabel}
                className="fixed z-[130] overflow-y-auto rounded-xl border border-border bg-popover py-1 shadow-lg ring-1 ring-slate-900/5"
                style={{
                  top: position.top,
                  left: position.left,
                  width: position.width,
                  maxHeight: position.maxHeight,
                }}
              >
                {options.every((option) => option.hidden) ? (
                  <div className="px-3 py-2 text-sm text-slate-500">
                    선택할 항목이 없습니다.
                  </div>
                ) : (
                  nodes.map((node, nodeIndex) =>
                    node.kind === 'option' ? (
                      renderOption(node)
                    ) : (
                      <div
                        key={`group-${node.label}-${nodeIndex}`}
                        role="group"
                        aria-label={node.label}
                      >
                        <div className="px-3 pb-1 pt-2 text-xs font-semibold text-slate-500">
                          {node.label}
                        </div>
                        {node.options.map(renderOption)}
                      </div>
                    ),
                  )
                )}
              </div>,
              portalTarget,
            )
          : null}
      </>
    );
  },
);
Select.displayName = 'Select';

export { Select };
