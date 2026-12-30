import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Ban,
  Bell,
  Bookmark,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Filter,
  FolderOpen,
  GitCompare,
  History,
  Image,
  Info,
  KeyRound,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  List,
  ListTree,
  LoaderCircle,
  LockOpen,
  LogIn,
  LogOut,
  type LucideIcon,
  Megaphone,
  MousePointerClick,
  Newspaper,
  Pencil,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  SquareCheckBig,
  Tag,
  Trash2,
  Undo2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';

import { cn } from '../../lib/utils';

import { Slot } from '@radix-ui/react-slot';

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent text-[13px] font-semibold tracking-[-0.01em] shadow-[0_1px_2px_rgb(15_23_42/0.14),inset_0_1px_0_rgb(255_255_255/0.16)] transition-all duration-150 hover:-translate-y-px hover:shadow-[0_3px_8px_rgb(15_23_42/0.16),inset_0_1px_0_rgb(255_255_255/0.18)] active:translate-y-0 active:shadow-[inset_0_2px_4px_rgb(15_23_42/0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'border-primary/70 bg-primary text-primary-foreground hover:bg-primary/90',
        destructive:
          'border-destructive/70 bg-destructive text-white hover:bg-destructive/90',
        outline:
          'border-input bg-card text-foreground shadow-[0_1px_2px_rgb(15_23_42/0.10),inset_0_1px_0_rgb(255_255_255/0.65)] hover:border-foreground/35 hover:bg-accent hover:text-accent-foreground',
        secondary:
          'border-border bg-secondary text-secondary-foreground hover:border-foreground/25 hover:bg-secondary/80',
        ghost:
          'text-muted-foreground shadow-none hover:bg-accent hover:text-accent-foreground hover:shadow-none active:shadow-none',
        link: 'text-primary shadow-none underline-offset-4 hover:translate-y-0 hover:shadow-none hover:underline active:shadow-none',
      },
      size: {
        default: 'h-8 px-3.5',
        sm: 'h-7 min-w-14 rounded-md px-3 text-xs',
        lg: 'h-9 rounded-md px-5 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

/**
 * 버튼 라벨 의미별 아이콘 규칙.
 *
 * 모든 액션 버튼은 라벨 앞에 의미에 맞는 아이콘을 둔다. 화면마다 아이콘을
 * 따로 넣으면 빠지는 버튼이 생기므로, 공통 Button이 라벨을 보고 아이콘을
 * 자동으로 앞에 붙인다. 이미 아이콘이 들어 있는 버튼은 그대로 둔다.
 * 특정 아이콘을 쓰거나 아이콘을 빼야 하면 `icon` prop으로 지정한다
 * (`icon={null}`이면 아이콘 없음).
 *
 * 위에서부터 먼저 일치하는 규칙을 적용하므로, 구체적인 표현을 앞에 둔다.
 */
const BUTTON_ICON_RULES: ReadonlyArray<{
  keywords: readonly string[];
  icon: LucideIcon;
  spin?: boolean;
}> = [
  {
    keywords: [
      '처리 중',
      '저장 중',
      '삭제 중',
      '업로드 중',
      '이동 중',
      '요청 중',
      '전송 중',
      '로그인 중',
      '준비 중',
    ],
    icon: LoaderCircle,
    spin: true,
  },
  { keywords: ['검색 초기화', '초기화'], icon: RotateCcw },
  { keywords: ['되돌리기', '돌아가기'], icon: Undo2 },
  { keywords: ['복원', '이력'], icon: History },
  { keywords: ['복구'], icon: ArchiveRestore },
  { keywords: ['휴지통'], icon: Trash2 },
  {
    keywords: ['영구 삭제', '삭제', '제거', '지우기', '모두삭제'],
    icon: Trash2,
  },
  { keywords: ['승인 신청'], icon: Send },
  {
    keywords: ['발행신청', '발행 신청', '상신', '신청하기', '신청'],
    icon: Send,
  },
  { keywords: ['반려', '거절'], icon: CircleX },
  { keywords: ['승인'], icon: CircleCheck },
  { keywords: ['비활성'], icon: Ban },
  { keywords: ['활성'], icon: CircleCheck },
  { keywords: ['Diff', '비교'], icon: GitCompare },
  { keywords: ['다운로드', '내보내기'], icon: Download },
  { keywords: ['업로드', '가져오기'], icon: Upload },
  { keywords: ['복사'], icon: Copy },
  { keywords: ['수정', '편집', '변경'], icon: Pencil },
  { keywords: ['저장'], icon: Save },
  { keywords: ['검색', '조회', '찾기'], icon: Search },
  { keywords: ['미리보기', '상세 보기', '보기', '표시'], icon: Eye },
  { keywords: ['숨기기'], icon: EyeOff },
  { keywords: ['선택 해제', '전체 해제'], icon: SquareCheckBig },
  { keywords: ['해제'], icon: LockOpen },
  { keywords: ['선택'], icon: MousePointerClick },
  {
    keywords: ['등록', '추가', '생성', '새 콘텐츠', '새로 만들기'],
    icon: Plus,
  },
  { keywords: ['취소', '닫기'], icon: X },
  { keywords: ['확인', '적용'], icon: Check },
  { keywords: ['다시 시도', '새로고침', '전환'], icon: RefreshCw },
  { keywords: ['로그아웃'], icon: LogOut },
  { keywords: ['로그인'], icon: LogIn },
  { keywords: ['이전'], icon: ChevronLeft },
  { keywords: ['다음'], icon: ChevronRight },
  { keywords: ['목록'], icon: List },
  { keywords: ['하위'], icon: ListTree },
  { keywords: ['상세 필터', '상세 조건', '간단히', '필터'], icon: Filter },
  { keywords: ['속성', 'Action 제어'], icon: SlidersHorizontal },
  { keywords: ['설정'], icon: Settings },
  { keywords: ['검증'], icon: ShieldCheck },
  { keywords: ['입력'], icon: PenLine },
  { keywords: ['연결정보', '연결'], icon: Link2 },
  { keywords: ['링크 열기', '열기'], icon: ExternalLink },
  { keywords: ['일정'], icon: CalendarClock },
  { keywords: ['기본으로 지정', '기본'], icon: Bookmark },
  { keywords: ['비밀번호'], icon: KeyRound },
  { keywords: ['권한'], icon: ShieldCheck },
  { keywords: ['메뉴 정보', '정보'], icon: Info },
  { keywords: ['본인결재건'], icon: ClipboardList },
  { keywords: ['본인요청건', '작성자', '계정'], icon: User },
  { keywords: ['그룹'], icon: Users },
  { keywords: ['템플릿'], icon: LayoutTemplate },
  { keywords: ['태그'], icon: Tag },
  { keywords: ['배너'], icon: Megaphone },
  { keywords: ['팝업'], icon: Bell },
  { keywords: ['게시물'], icon: Newspaper },
  { keywords: ['이미지', '자산'], icon: Image },
  { keywords: ['경로', '폴더', 'Parent', 'Root'], icon: FolderOpen },
  { keywords: ['콘텐츠'], icon: FileText },
  { keywords: ['전체'], icon: LayoutGrid },
  { keywords: ['이동'], icon: ArrowRight },
  { keywords: ['돌아가'], icon: ArrowLeft },
];

function extractLabel(children: React.ReactNode): string {
  let label = '';
  React.Children.forEach(children, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      label += String(child);
    } else if (React.isValidElement(child)) {
      const props = child.props as { children?: React.ReactNode };
      if (props.children != null) label += extractLabel(props.children);
    }
  });
  return label.replace(/\s+/g, ' ').trim();
}

/** 이미 아이콘(컴포넌트·svg)이 들어 있는 버튼인지 확인한다. */
function hasIconChild(children: React.ReactNode): boolean {
  let found = false;
  React.Children.forEach(children, (child) => {
    if (found || !React.isValidElement(child)) return;
    if (typeof child.type !== 'string' || child.type === 'svg') {
      found = true;
      return;
    }
    const props = child.props as { children?: React.ReactNode };
    if (props.children != null && hasIconChild(props.children)) found = true;
  });
  return found;
}

function resolveButtonIcon(
  label: string,
  variant: VariantProps<typeof buttonVariants>['variant'],
): React.ReactNode {
  const rule = BUTTON_ICON_RULES.find(({ keywords }) =>
    keywords.some((keyword) => label.includes(keyword)),
  );
  const Icon = rule?.icon ?? (variant === 'destructive' ? Trash2 : Check);
  return (
    <Icon
      aria-hidden
      data-button-icon
      className={rule?.spin ? 'animate-spin' : undefined}
    />
  );
}

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * 라벨 앞에 둘 아이콘. 지정하지 않으면 라벨 의미에 맞는 아이콘을
   * 자동으로 붙이고, `null`이면 아이콘을 붙이지 않는다.
   */
  icon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, icon, children, ...props },
    ref,
  ) => {
    const label = extractLabel(children);
    const showIcon =
      size !== 'icon' && label.length > 0 && !hasIconChild(children);
    let leadingIcon: React.ReactNode = null;
    if (showIcon) {
      leadingIcon =
        icon === undefined ? resolveButtonIcon(label, variant) : icon;
    }

    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{
        children?: React.ReactNode;
      }>;
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {React.cloneElement(
            child,
            undefined,
            leadingIcon,
            child.props.children,
          )}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        {leadingIcon}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
