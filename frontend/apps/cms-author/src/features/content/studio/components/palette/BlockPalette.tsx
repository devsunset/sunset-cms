'use client';

import {
  Code2,
  CreditCard,
  Download,
  GalleryHorizontal,
  LayoutGrid,
  List,
  type LucideIcon,
  Megaphone,
  Minus,
  MousePointerClick,
  Rows3,
  Search,
  Table2,
  Video,
} from 'lucide-react';

import {
  IconChevronLeft,
  IconChevronUp,
  IconPlus,
} from '@/shared/components/ui-icons';

import { useDraggable, useDroppable } from '@dnd-kit/core';
import { listBlockDefinitions } from '@sunset/cms-blocks';
import { cn, Input } from '@sunset/ui';

type PaletteItemProps = Readonly<{
  type: string;
  label: string;
  description: string;
  icon:
    | 'heading'
    | 'quote'
    | 'richText'
    | 'layout'
    | 'image'
    | 'gallery'
    | 'video'
    | 'table'
    | 'list'
    | 'cta'
    | 'card'
    | 'accordion'
    | 'tabs'
    | 'divider'
    | 'code'
    | 'file'
    | 'banner';
  onAddBlock: (type: string) => void;
}>;

const SIMPLE_ICONS: ReadonlyMap<string, LucideIcon> = new Map(
  Object.entries({
    gallery: GalleryHorizontal,
    video: Video,
    table: Table2,
    list: List,
    cta: MousePointerClick,
    card: CreditCard,
    accordion: Rows3,
    tabs: LayoutGrid,
    divider: Minus,
    code: Code2,
    file: Download,
    banner: Megaphone,
  }),
);

function BlockTypeIcon({ icon }: Readonly<{ icon: PaletteItemProps['icon'] }>) {
  const SimpleIcon = SIMPLE_ICONS.get(icon);
  if (SimpleIcon != null) {
    return <SimpleIcon className="h-4 w-4" strokeWidth={2} aria-hidden />;
  }
  if (icon === 'heading') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-4 w-4"
        aria-hidden
      >
        <path d="M4 6v12" strokeLinecap="round" />
        <path d="M10 6v12" strokeLinecap="round" />
        <path d="M4 12h6" strokeLinecap="round" />
        <path d="M16 8h4" strokeLinecap="round" />
        <path d="M18 8v8" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === 'quote') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-4 w-4"
        aria-hidden
      >
        <path d="M7 8h10v5a5 5 0 0 1-5 5H9" strokeLinejoin="round" />
        <path d="M7 8v7" strokeLinecap="round" />
        <path d="M7 20v-2" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === 'layout') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-4 w-4"
        aria-hidden
      >
        <rect x="3" y="4" width="8" height="16" rx="1" />
        <rect x="13" y="4" width="8" height="16" rx="1" />
      </svg>
    );
  }
  if (icon === 'image') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-4 w-4"
        aria-hidden
      >
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" stroke="none" />
        <path
          d="M21 15l-5-5L5 21"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="h-4 w-4"
      aria-hidden
    >
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
        strokeLinejoin="round"
      />
      <path d="M14 2v6h6" strokeLinejoin="round" />
      <path d="M16 13H8" strokeLinecap="round" />
      <path d="M16 17H8" strokeLinecap="round" />
      <path d="M10 9H8" strokeLinecap="round" />
    </svg>
  );
}

function PaletteItem({
  type,
  label,
  description,
  icon,
  onAddBlock,
}: PaletteItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { source: 'palette', blockType: type },
  });
  const { setNodeRef: setDroppableNodeRef, isOver } = useDroppable({
    id: `palette-item-${type}`,
  });
  let stateClass =
    'border-slate-200 bg-white shadow-sm hover:border-slate-300 hover:shadow';
  if (isDragging) {
    stateClass =
      'scale-[0.99] border-blue-400 bg-blue-50/80 opacity-40 shadow-md ring-2 ring-blue-200/60';
  } else if (isOver) {
    stateClass = 'border-blue-300 bg-blue-50/50 ring-2 ring-blue-100 shadow-sm';
  }
  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        setDroppableNodeRef(node);
      }}
      className={cn(
        'w-full rounded-lg border px-3 py-2.5 text-left transition-[box-shadow,background-color,border-color]',
        'cursor-grab touch-none select-none active:cursor-grabbing',
        'focus-visible:ring-2 focus-visible:ring-blue-500/35 focus-visible:ring-offset-2 focus-visible:outline-none',
        stateClass,
      )}
      {...{ ...attributes, role: undefined, tabIndex: undefined }}
      {...listeners}
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 rounded bg-slate-100 p-1 text-slate-600">
          <BlockTypeIcon icon={icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">
            {label}
          </span>
          <span
            className="mt-0.5 block truncate text-xs whitespace-nowrap text-slate-500"
            title={description}
          >
            {description}
          </span>
        </span>
        <button
          type="button"
          className="relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
          title="캔버스에 추가"
          aria-label={`${label} 블록을 캔버스에 추가`}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={() => {
            onAddBlock(type);
          }}
        >
          <IconPlus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

type BlockPaletteProps = Readonly<{
  paletteOrder: readonly string[];
  onAddBlock: (type: string) => void;
  /** 로컬 검색어(부모에서 순서 저장 스킵 여부 판단용) */
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  /** 넓은 화면(xl)에서 패널을 접어 캔버스만 크게 볼 때 */
  onCollapse?: () => void;
}>;

function paletteDefMatchesQuery(
  def: { label: string; description: string },
  normalizedQuery: string,
): boolean {
  if (normalizedQuery.length === 0) {
    return true;
  }
  return (
    def.label.toLowerCase().includes(normalizedQuery) ||
    def.description.toLowerCase().includes(normalizedQuery)
  );
}

export function BlockPalette({
  paletteOrder,
  onAddBlock,
  searchQuery,
  onSearchQueryChange,
  onCollapse,
}: BlockPaletteProps) {
  const defs = listBlockDefinitions();
  const orderSet = new Set(paletteOrder);
  const defByType = new Map(defs.map((def) => [def.type, def]));
  const orderedDefs = paletteOrder
    .map((t) => defByType.get(t))
    .filter((def): def is NonNullable<typeof def> => def != null);
  const restDefs = defs.filter((def) => !orderSet.has(def.type));
  const finalDefs = [...orderedDefs, ...restDefs];
  const q = searchQuery.trim().toLowerCase();
  const visibleDefs = finalDefs.filter((def) => paletteDefMatchesQuery(def, q));
  return (
    <aside className="min-h-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h2 className="min-w-0 shrink-0 text-sm font-semibold [word-break:keep-all] whitespace-nowrap text-slate-900">
          컴포넌트
        </h2>
        {onCollapse ? (
          <button
            type="button"
            className="inline-flex shrink-0 rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
            title="패널 접기"
            aria-label="컴포넌트 패널 접기"
            onClick={() => {
              onCollapse();
            }}
          >
            <IconChevronUp className="h-4 w-4 xl:hidden" aria-hidden />
            <IconChevronLeft className="hidden h-4 w-4 xl:block" aria-hidden />
          </button>
        ) : null}
      </div>
      <div className="relative mb-3">
        <label htmlFor="block-palette-search" className="sr-only">
          컴포넌트명 검색
        </label>
        <Input
          id="block-palette-search"
          type="text"
          enterKeyHint="search"
          value={searchQuery}
          placeholder="컴포넌트명 검색"
          autoComplete="off"
          aria-label="컴포넌트명 검색"
          className="h-9 pe-9 text-sm"
          onChange={(e) => {
            onSearchQueryChange(e.target.value);
          }}
        />
        <span
          className="pointer-events-none absolute inset-y-0 end-2 flex items-center text-slate-400"
          aria-hidden
        >
          <Search className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1">
        {visibleDefs.length === 0 ? (
          <p className="col-span-full rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-3 py-4 text-center text-xs text-slate-500">
            검색 결과가 없습니다.
          </p>
        ) : (
          visibleDefs.map((def) => (
            <PaletteItem
              key={def.type}
              type={def.type}
              label={def.label}
              description={def.description}
              icon={def.icon}
              onAddBlock={onAddBlock}
            />
          ))
        )}
      </div>
    </aside>
  );
}
