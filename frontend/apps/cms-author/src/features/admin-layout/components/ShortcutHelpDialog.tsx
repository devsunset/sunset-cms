'use client';

import { ModalShell } from '@/shared/components/ModalShell';
import { IconX } from '@/shared/components/ui-icons';

const SHORTCUTS: ReadonlyArray<{ keys: string; description: string }> = [
  { keys: '?', description: '이 단축키 안내 열기·닫기' },
  { keys: '/', description: '현재 화면의 검색 입력으로 이동' },
  { keys: 'Esc', description: '열려 있는 창·메뉴 닫기' },
  { keys: 'Tab / Shift+Tab', description: '다음·이전 항목으로 이동' },
  { keys: 'Enter', description: '검색 실행 또는 선택한 버튼 실행' },
];

/** 키보드 단축키 안내. 헤더 버튼 또는 `?` 키로 연다. */
export function ShortcutHelpDialog({
  open,
  onClose,
}: Readonly<{ open: boolean; onClose: () => void }>) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabelledBy="shortcut-help-title"
    >
      <div className="w-[min(100vw-2rem,26rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="shortcut-help-title"
              className="text-sm font-semibold text-slate-900"
            >
              키보드 단축키
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              입력 칸에 쓰는 중에는 단축키가 동작하지 않습니다.
            </p>
          </div>
          <button
            type="button"
            aria-label="단축키 안내 닫기"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
        <dl className="divide-y divide-slate-100 px-5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-4 py-3"
            >
              <dt>
                <kbd className="inline-flex min-w-8 items-center justify-center rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs font-semibold text-slate-700 shadow-[0_1px_0_hsl(var(--sunset-shadow)/0.18)]">
                  {item.keys}
                </kbd>
              </dt>
              <dd className="text-right text-sm text-slate-600">
                {item.description}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </ModalShell>
  );
}
