# SUNSET CMS - 프론트엔드 개발 가이드

> 현행화 기준: 현재 작업본 코드·의존성 파일. 공통 규칙의 정본은 `code-guide.md`다.
>
> - `cms-author`/`cms-publish` 운영 메뉴와 API 프록시 경로는 현재 구현 상태 기준으로 유지됩니다.
> - Publish 캐시/ISR 및 검색 운영 UI(`캐시 운영`, `검색 운영`)는 문서 하단 16, 17장을 최신 기준으로 유지합니다.
> - 백엔드 Controller OpenAPI 정비 완료에 따라, 프론트엔드에서 참조하는 Swagger 스펙 일관성이 확보되었습니다.

## 1. 개발 환경 설정

### 1.1 필수 요구사항

| 항목 | 버전 |
|------|------|
| **Node.js** | 26 LTS (`engines: >=26.0.0`) |
| **npm** | Node 26 동봉 버전 (npm workspaces 사용) |
| **TypeScript** | 6.0.2 |

### 1.2 프로젝트 설치 및 실행

```bash
# 의존성 설치 (루트에서)
cd frontend
npm ci

# 개발 서버 실행
npm run dev:author      # cms-author (포트 3001)
npm run dev:publish     # cms-publish (포트 3000)

# 빌드
npm run build:author    # cms-author 프로덕션 빌드
npm run build:publish   # cms-publish 프로덕션 빌드

# 린트 & 포맷
npm run lint            # ESLint 검사
npm run lint:fix        # ESLint 자동 수정
npm run format          # Prettier 포맷팅
```

---

## 2. 모노레포 구조

```
frontend/
├── apps/
│   ├── cms-author/           # 관리자 포털 (Next.js, 포트 3001)
│   └── cms-publish/          # 퍼블리싱 포털 (Next.js, 포트 3000)
├── packages/
│   ├── api-common/           # API fetch 유틸리티, 프록시 헬퍼
│   ├── cms-blocks/           # 블록 시스템 (에디터/렌더러)
│   ├── cms-common/           # 공유 레이아웃, 공통 페이지
│   ├── cms-pages/            # 사이트별 화면 모듈 레지스트리
│   ├── cms-theme/            # 테마 및 스타일 시스템
│   └── ui/                   # 공유 UI 컴포넌트 (shadcn 스타일)
├── package.json              # 루트 워크스페이스 설정
├── eslint.config.mjs         # ESLint 설정
├── playwright.config.ts      # E2E 테스트 설정
└── scripts/                  # 빌드/유틸 스크립트
```

### 패키지 참조 방법

```typescript
// 패키지 임포트 (npm workspace 별칭)
import { Button } from '@sunset/ui';
import { apiFetchJson } from '@sunset/api-common';
import { CmsBlockEditor } from '@sunset/cms-blocks';
```

### next.config.ts 트랜스파일 설정

```typescript
// 공유 패키지를 Next.js가 트랜스파일하도록 설정
const nextConfig = {
  transpilePackages: ['@sunset/ui', '@sunset/cms-blocks'],
};
```

---

## 3. Next.js App Router 구조

### 3.1 디렉토리 구조

```
src/
├── app/
│   ├── (auth)/                    # 인증 그룹 (로그인, 비밀번호 변경)
│   │   └── login/
│   │       ├── page.tsx
│   │       └── change-password/page.tsx
│   ├── admin/                     # 관리자 영역
│   │   ├── layout.tsx             # AdminLayout (사이드바, 헤더)
│   │   ├── page.tsx               # 대시보드
│   │   ├── authors/page.tsx
│   │   ├── assets/
│   │   │   ├── list/page.tsx
│   │   │   ├── edit/page.tsx
│   │   │   └── trash/page.tsx
│   │   └── [기능별 페이지들...]
│   ├── api/                       # API 프록시 라우트
│   │   ├── auth/[...nextauth]/route.ts
│   │   ├── admin/                 # 백엔드 프록시
│   │   │   ├── authors/
│   │   │   ├── assets/
│   │   │   └── contents/
│   │   └── public/
│   └── providers.tsx              # 루트 프로바이더
├── features/                      # 기능 모듈
├── shared/                        # 공유 컴포넌트/훅
└── styles/                        # 글로벌 스타일
```

### 3.2 페이지 컴포넌트 작성

```tsx
// app/admin/authors/page.tsx
import { AuthorsManagementPage } from '@/features/site/authors/components/AuthorsManagementPage';

export default function AuthorsPage() {
  return <AuthorsManagementPage />;
}
```

> **규칙:** 페이지 파일은 얇게 유지하고, 실제 로직은 `features/` 모듈에 위임합니다.

---

## 4. Feature 모듈 패턴

### 4.1 디렉토리 구조

```
features/[그룹]/[단위]/
├── components/        # React 컴포넌트 (표는 components/table/)
├── hooks/             # 커스텀 훅 (데이터 패칭, 상태)
├── lib/               # 기능별 유틸리티 (모델·스토어·컨텍스트·상수·설정은 lib/ 아래 하위 폴더)
├── services/          # API 호출 함수
└── types/             # TypeScript 타입 정의
```

모든 기능 단위는 위 다섯 폴더를 모두 둔다(비어도 `.gitkeep` 유지). 단위 루트에 파일을 두지 않는다(배럴 `index.ts` 제외). 파일명은 컴포넌트 TSX PascalCase, 훅 `useXxx.ts(x)`, 그 외 TS kebab-case, 폴더명 kebab-case로 통일한다. API 데이터 타입은 `*Request`/`*Response`로 통일하고 `*Dto`/데이터 `*Row`/`*Params` 타입명을 만들지 않는다. 정본 규칙은 `code-guide.md` 6장이다.

### 4.2 예시: Authors 기능 모듈

```
features/site/authors/
├── components/
│   └── AuthorsManagementPage.tsx    # 메인 페이지 컴포넌트
├── hooks/
│   └── useAuthors.ts                # 데이터 패칭 훅
├── services/
│   └── authors.ts                   # API 호출 함수
└── types/
    └── index.ts                     # AuthorItem, AuthorCreateRequest 등
```

---

## 5. API 통합 패턴

### 5.1 계층 구조

```
컴포넌트 → 훅 (useAuthors) → 서비스 (fetchAuthors) → apiFetchJson → API Route → 백엔드
```

### 5.2 서비스 함수 작성

```typescript
// features/site/authors/services/authors.ts
import { apiFetchJson, type ApiResponse } from '@sunset/api-common';
import type { AuthorItem } from '../types';

export async function fetchAuthors(filters?: Record<string, string>) {
  const qs = new URLSearchParams(filters).toString();
  return apiFetchJson<ApiResponse<readonly AuthorItem[]>>(
    `/api/admin/authors?${qs}`
  );
}

export async function createAuthor(data: AuthorCreateRequest) {
  return apiFetchJson<ApiResponse<AuthorItem>>('/api/admin/authors', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateAuthor(id: string, data: AuthorUpdateRequest) {
  return apiFetchJson<ApiResponse<AuthorItem>>(`/api/admin/authors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteAuthor(id: string) {
  return apiFetchJson<ApiResponse<void>>(`/api/admin/authors/${id}`, {
    method: 'DELETE',
  });
}
```

### 5.3 커스텀 훅 작성

```typescript
// features/site/authors/hooks/useAuthors.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchAuthors, createAuthor, deleteAuthor } from '../services/authors';

export function useAuthors(filters?: Record<string, string>) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['author-authors', filters],
    queryFn: () => fetchAuthors(filters),
  });

  const createMutation = useMutation({
    mutationFn: createAuthor,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['author-authors'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAuthor,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['author-authors'] });
    },
  });

  return {
    data: query.data?.data,
    isLoading: query.isLoading,
    error: query.error,
    create: createMutation.mutateAsync,
    remove: deleteMutation.mutateAsync,
  };
}
```

### 5.4 apiFetchJson 유틸리티

```typescript
// @sunset/api-common
async function apiFetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  // - 자동 Content-Type 헤더 추가 (JSON body인 경우)
  // - HTTP 에러 → Error 던짐
  // - 빈 응답 (200, 204, 205) → NO_CONTENT 성공 응답
  // - 응답 규약: { success, code, message, data, timestamp }
}
```

### 5.5 API Route 프록시

```typescript
// app/api/admin/authors/route.ts
import { proxyAuthorGet, proxyAuthorPost } from '@/shared/lib/proxy';

export async function GET(request: NextRequest) {
  return proxyAuthorGet(request, '/api/authors');
}

export async function POST(request: NextRequest) {
  return proxyAuthorPost(request, '/api/authors');
}
```

> **핵심:** NextAuth 세션에서 Spring Session Cookie를 추출하여 백엔드로 전달합니다.

---

## 6. 상태 관리

### 6.1 서버 상태 — TanStack React Query

```typescript
// providers.tsx에서 QueryClient 설정
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,                  // 즉시 stale 처리 (관리자 앱)
      retry: 1,                      // 1회 재시도
      refetchOnWindowFocus: true,    // 포커스 시 재조회
    },
  },
});
```

**쿼리 키 규칙:**

```typescript
// 기능-리소스 패턴
['author-authors']
['author-assets', { page, size, keyword }]
['author-contents', contentId]
['author-users']
```

### 6.2 클라이언트 상태 — Zustand

```typescript
// 콘텐츠 스튜디오 히스토리 스토어
import { create } from 'zustand';

interface StudioHistoryState {
  past: BlockState[];
  future: BlockState[];
  push: (state: BlockState) => void;
  undo: () => void;
  redo: () => void;
}

export const useStudioHistoryStore = create<StudioHistoryState>((set) => ({
  past: [],
  future: [],
  push: (state) => set((s) => ({
    past: [...s.past, state],
    future: [],
  })),
  undo: () => { /* ... */ },
  redo: () => { /* ... */ },
}));
```

### 6.3 UI 상태 — Context API

```typescript
// 토스트 알림, 확인 다이얼로그, 헤더 액션 등
// providers.tsx에서 제공

<SessionProvider>
  <QueryClientProvider client={queryClient}>
    <ToastProvider>
      <ConfirmProvider>
        {children}
      </ConfirmProvider>
    </ToastProvider>
  </QueryClientProvider>
</SessionProvider>
```

### 6.4 글로벌 로딩 상태

```typescript
// Zustand 스토어로 React Query fetch 카운트와 동기화
// GlobalFetchLoading 컴포넌트가 오버레이 스피너 표시
// 특정 쿼리 제외 가능 (assets, folders, facets)
```

---

## 7. 컴포넌트 개발 패턴

### 7.1 UI 컴포넌트 (shadcn 스타일)

```tsx
// @sunset/ui - Button 예시
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
```

### 7.2 기능 컴포넌트

```tsx
'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@sunset/ui';
import { useToast } from '@/shared/components/toast/useToast';
import { useAuthors } from '../hooks/useAuthors';

export function AuthorsManagementPage() {
  const { data, isLoading, create, remove } = useAuthors();
  const { toast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleCreate = async (formData: AuthorCreateRequest) => {
    try {
      await create(formData);
      toast({ title: '저자가 생성되었습니다.' });
      setIsModalOpen(false);
    } catch (error) {
      toast({ title: '생성 실패', variant: 'destructive' });
    }
  };

  if (isLoading) return <div>로딩 중...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">저자 관리</h1>
        <Button onClick={() => setIsModalOpen(true)}>새 저자</Button>
      </div>

      <SystemDataTable
        columns={columns}
        data={data ?? []}
        onDelete={remove}
      />

      {isModalOpen && (
        <ModalShell onClose={() => setIsModalOpen(false)}>
          <AuthorForm onSubmit={handleCreate} />
        </ModalShell>
      )}
    </div>
  );
}
```

### 7.3 공유 컴포넌트

| 컴포넌트 | 위치 | 용도 |
|----------|------|------|
| `ToastProvider` / `useToast` | `shared/components/toast/` | 알림 토스트 (3500ms 자동 닫힘) |
| `ConfirmProvider` | `shared/components/` | 확인 다이얼로그 |
| `SystemDataTable` | `shared/components/` | 데이터 테이블 래퍼 |
| `GlobalFetchLoading` | `shared/components/` | 글로벌 로딩 오버레이 |
| `ModalShell` | `shared/components/` | 모달 래퍼 |
| `ListPaging` | `shared/components/` | 페이지네이션 컨트롤 |
| `FilterControls` | `shared/components/` | 필터 UI |
| `DatetimeLocalPopoverField` | `shared/components/` | 날짜 선택 입력 |

---

## 8. 폼 처리

### 8.1 React Hook Form + Zod

```tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Label } from '@sunset/ui';

const authorSchema = z.object({
  name: z.string().min(1, '이름을 입력해주세요'),
  email: z.string().email('올바른 이메일을 입력해주세요'),
  bio: z.string().optional(),
});

type AuthorFormData = z.infer<typeof authorSchema>;

interface AuthorFormProps {
  defaultValues?: Partial<AuthorFormData>;
  onSubmit: (data: AuthorFormData) => void;
}

export function AuthorForm({ defaultValues, onSubmit }: AuthorFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthorFormData>({
    resolver: zodResolver(authorSchema),
    defaultValues,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Label htmlFor="name">이름</Label>
        <Input id="name" {...register('name')} />
        {errors.name && (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        )}
      </div>

      <div>
        <Label htmlFor="email">이메일</Label>
        <Input id="email" type="email" {...register('email')} />
        {errors.email && (
          <p className="text-sm text-destructive">{errors.email.message}</p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? '저장 중...' : '저장'}
      </Button>
    </form>
  );
}
```

---

## 9. 스타일링 가이드

### 9.1 Tailwind CSS + CSS Variables

```css
/* styles/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --primary: 222.2 47.4% 11.2%;
    --primary-foreground: 210 40% 98%;
    --destructive: 0 84.2% 60.2%;
    --muted: 210 40% 96.1%;
    --accent: 210 40% 96.1%;
    --border: 214.3 31.8% 91.4%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    /* ... 다크모드 변수 */
  }
}
```

### 9.2 유틸리티 함수

```typescript
// cn() - 조건부 클래스 결합
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// 사용 예시
<div className={cn(
  'flex items-center gap-2 rounded-lg p-4',
  isActive && 'bg-primary text-primary-foreground',
  isDisabled && 'opacity-50 cursor-not-allowed',
  className
)} />
```

### 9.3 스타일링 규칙

- **인라인 스타일 금지** — Tailwind 유틸리티 클래스 사용
- **커스텀 CSS 최소화** — globals.css의 CSS 변수와 Tailwind 확장 활용
- **다크모드** — `class` 전략 (`darkMode: 'class'`)
- **Prettier 플러그인** — `prettier-plugin-tailwindcss`로 클래스 자동 정렬

---

## 10. 블록 시스템 (CMS Blocks)

### 10.1 블록 타입

| 블록 | 설명 |
|------|------|
| `heading` | 제목 (h1~h6) |
| `image` | 이미지 |
| `rich-text` | Lexical 리치 텍스트 에디터 |
| `quote` | 인용문 |
| `layout` (row) | 레이아웃 컨테이너 |
| `ai-summary` | AI 요약 |
| `promo-banner` | 프로모션 배너 |
| `qa` | Q&A |

### 10.2 블록 API

```typescript
// 블록 레지스트리
import {
  createDefaultBlock,
  listBlockDefinitions,
  parseSerializedBlock,
} from '@sunset/cms-blocks';

// 새 블록 생성
const newBlock = createDefaultBlock('heading');

// 등록된 블록 목록
const definitions = listBlockDefinitions();

// 직렬화된 블록 파싱
const block = parseSerializedBlock(serializedData);
```

### 10.3 에디터 vs 렌더러

```tsx
// 관리자 편집 (cms-author)
import { CmsBlockEditor } from '@sunset/cms-blocks';
<CmsBlockEditor blocks={blocks} onChange={setBlocks} />

// 공개 렌더링 (cms-publish)
import { ClientContentBlockRenderer } from '@sunset/cms-blocks';
<ClientContentBlockRenderer blocks={publishedBlocks} />
```

---

## 11. 인증 설정

### 11.1 NextAuth 설정

```typescript
// features/auth/config/nextAuth.ts
export const authOptions = {
  providers: [
    CredentialsProvider({
      credentials: {
        username: { type: 'text' },
        password: { type: 'password' },
      },
      authorize: async (credentials) => {
        // 백엔드 AuthService에 검증 요청
        const res = await fetch(`${AUTHOR_API_URL}/api/auth/login`, {
          method: 'POST',
          body: JSON.stringify(credentials),
        });
        // Spring Session Cookie 추출하여 JWT에 저장
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 60,       // 30분
    updateAge: 5 * 60,     // 5분마다 갱신
  },
  callbacks: {
    jwt({ token, user }) {
      // authorSessionCookie, role, userId, mustChangePassword 저장
    },
    session({ session, token }) {
      // 세션에 커스텀 필드 매핑
    },
  },
};
```

### 11.2 세션 사용

```typescript
// 클라이언트 컴포넌트
import { useSession } from 'next-auth/react';

function MyComponent() {
  const { data: session, status } = useSession();

  if (status === 'loading') return <div>로딩 중...</div>;
  if (status === 'unauthenticated') redirect('/login');

  return <div>환영합니다, {session.user.name}</div>;
}
```

---

## 12. 린트 및 코드 품질

### 12.1 ESLint 설정

```javascript
// eslint.config.mjs
export default [
  ...nextCoreWebVitals,
  ...prettier,
  {
    plugins: {
      'unused-imports': unusedImports,
      'simple-import-sort': simpleImportSort,
      'jsx-a11y': jsxA11y,
      'security': security,
      'sonarjs': sonarjs,
      'unicorn': unicorn,
    },
    rules: {
      'unused-imports/no-unused-imports': 'error',
      'simple-import-sort/imports': 'error',
      // 중첩 조건문 금지, 부정 조건 금지, 접근성 체크
    },
  },
];
```

### 12.2 Import 정렬 규칙

```typescript
// 1. React/Next.js
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// 2. 서드파티 라이브러리
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

// 3. 내부 패키지 (@sunset/*)
import { Button } from '@sunset/ui';

// 4. 앱 내부 절대 경로 (@/*)
import { useToast } from '@/shared/components/toast/useToast';

// 5. 상대 경로
import { AuthorForm } from './AuthorForm';
```

### 12.3 Git Hooks (Husky + lint-staged)

```json
// 커밋 시 자동으로 lint-staged 실행
// staged 파일에 대해 ESLint + Prettier 적용
```

---

## 13. E2E 테스트

### 13.1 Playwright 설정

```typescript
// playwright.config.ts
export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://localhost:3001',
  },
});
```

### 13.2 테스트 실행

```bash
# E2E 테스트 실행
npm run test:e2e

# 로컬 환경 E2E 테스트
npm run test:e2e:local
```

---

## 14. 환경 변수

```env
# .env.local (cms-author)
AUTHOR_API_URL=http://localhost:8081    # 백엔드 Author API
NEXTAUTH_URL=http://localhost:3001     # NextAuth 기본 URL
NEXTAUTH_SECRET=your-secret-key        # JWT 암호화 키
CSP_MODE=report-only                   # CSP 모드 (report-only | enforce)
```

---

## 15. 개발 시 주의사항

### 체크리스트

- [ ] 페이지 파일은 얇게 유지 → `features/` 모듈에 위임
- [ ] 서버 컴포넌트가 기본, 클라이언트 필요 시 `'use client'` 명시
- [ ] API 호출은 서비스 → 훅 → 컴포넌트 계층 유지
- [ ] React Query 키는 `[기능-리소스, 필터]` 패턴 사용
- [ ] 뮤테이션 성공 시 관련 쿼리 무효화 (`invalidateQueries`)
- [ ] 폼 검증은 Zod 스키마 + React Hook Form 조합
- [ ] 스타일은 Tailwind 유틸리티 클래스만 사용 (인라인 스타일 금지)
- [ ] 조건부 클래스는 `cn()` 유틸리티 사용
- [ ] 컴포넌트 변형은 CVA (class-variance-authority) 사용
- [ ] Import 정렬 규칙 준수 (simple-import-sort)
- [ ] 미사용 import 제거 (`unused-imports` 플러그인)
- [ ] 토스트 알림으로 사용자 피드백 제공
- [ ] 에러 처리 시 `useToastMutationError` 훅 활용
- [ ] HTML 삽입 시 반드시 `sanitize-html` 사용

---

## 16. 공개 콘텐츠 캐시/ISR 반영 사항 (2026-04)

### 16.1 cms-publish ISR 1차 적용

- 대상 페이지
  - `apps/cms-publish/src/app/page.tsx` → `revalidate = 60`
  - `apps/cms-publish/src/app/contents/page.tsx` → `revalidate = 60`
  - `apps/cms-publish/src/app/[...slug]/page.tsx` → `revalidate = 120`
  - `apps/cms-publish/src/app/contents/[slug]/page.tsx` → `revalidate = 180`
- 기존 `dynamic = 'force-dynamic'` 강제 설정을 공개 읽기 페이지에서 완화

### 16.2 Publish 데이터 fetch 캐시 정책

- 구현 위치: `apps/cms-publish/src/features/content/services/content.ts`
- 주요 조회 API 호출을 `cache: 'no-store'`에서 `next.revalidate` 기반으로 전환
- 조회수 수집 API(`/api/contents/hits`)는 기존처럼 동적 처리 유지

### 16.3 cms-author 운영 UI 추가

- 신규 페이지: `apps/cms-author/src/app/admin/site/cache/page.tsx`
- 기능
  - scope 선택(`ALL`, `CONTENT_ONLY`, `MODULES_ONLY`)
  - 실행 사유 입력 + confirm 후 무효화 실행
  - 실행 결과 표시(삭제 key 수, 소요 시간)
- Redis 비활성 대응
  - 상태 API 조회(`GET /api/admin/cache/publish/status`)
  - 화면 배너 노출 + 실행 버튼 비활성화

---

## 17. 검색 인덱스 운영 UI 반영 사항 (2026-04)

### 17.1 cms-author 검색 운영 페이지

- 신규 페이지: `apps/cms-author/src/app/admin/site/search-index/page.tsx`
- 메뉴 위치: `사이트 관리 > 검색 운영`
- 주요 기능:
  - `인덱스 재생성 후 실행(권장)` 옵션
  - `전체 재색인 실행` 버튼 + confirm
  - 실행 결과(대상 수/성공/실패/소요 시간) 즉시 표시

### 17.2 BFF 프록시 연동

- 라우트: `apps/cms-author/src/app/api/admin/site/search/reindex-all/route.ts`
- publish admin API 호출:
  - `POST /api/admin/site/search/reindex-all?recreateIndex=true|false`
- 인증:
  - `cms-author` 세션 쿠키를 publish API로 전달

### 17.3 권한/UX 정책

- `SEARCH_INDEX:READ` 없으면 화면 조회 불가
- `SEARCH_INDEX:UPDATE` 없으면 실행 버튼 동작 차단
- 장시간 작업 고려:
  - 실행 중 버튼 비활성
  - 결과 요약 값으로 운영자 피드백 제공

---

## 18. 리팩토링 이후 feature 작성 기준 (권장)

현재 `cms-author`는 `content/site/system/stats/logs/assets` 상위 도메인 그룹 기준으로 정리되어 있습니다. 신규 기능은 기존 경계를 따르되, 아래 규칙으로 파일 배치를 통일합니다.

| 파일 종류 | 권장 위치 |
|-----------|----------|
| 페이지 엔트리 | `app/admin/<domain>/**/page.tsx` |
| 페이지 조합 컴포넌트 | `features/<domain>/components/*Page.tsx` |
| API 호출 | `features/<domain>/services/*.ts` |
| query/mutation 훅 | `features/<domain>/hooks/*.ts` |
| 도메인 타입 | `features/<domain>/types/*.ts` |

작성 원칙:

- route 파일은 페이지 조합만 수행(비즈니스 로직 금지)
- API 호출 함수는 재사용 가능한 순수 함수로 분리
- UI 컴포넌트에서 fetch 직접 호출 대신 훅을 경유

---

## 19. BFF Route Handler 작성 템플릿

### 19.1 기본 패턴

```typescript
import { NextRequest } from 'next/server';
import { proxyAuthorGet, proxyAuthorPost } from '@/shared/server/proxy';

export async function GET(request: NextRequest) {
  return proxyAuthorGet(request, '/api/admin/site/cache/publish/status');
}

export async function POST(request: NextRequest) {
  return proxyAuthorPost(request, '/api/admin/site/cache/publish/flush');
}
```

### 19.2 작성 시 주의점

- 백엔드 URL을 하드코딩하지 않고 공통 proxy 유틸 사용
- 쿠키/인증 헤더 전달은 route handler 책임
- query string은 원본 request 기준으로 보존 전달
- 실패 응답도 `ApiResponse` 형태를 유지하도록 normalize

---

## 20. 프론트 운영 트러블슈팅 가이드

### 20.1 "검색 버튼 누를 때 전체 화면이 번쩍임"

1. global fetch 로딩 제외 키(`EXCLUDED_GLOBAL_FETCH_QUERY_KEYS`) 확인
2. 백그라운드 BFF 경로 제외(`isBackgroundAdminBffPath`) 확인
3. 쿼리 재요청 시 `keepPreviousData`/UI skeleton 분리 여부 확인

### 20.2 "Diff 팝업이 일반 탭으로 열림"

1. `openContentDiffInWindow` 사용 여부 확인
2. Diff 페이지 게이트 컴포넌트 적용 여부 확인
3. 레이아웃 제외 접두(`AdminRouteShell`) 포함 여부 확인

### 20.3 "이미지 URL은 맞는데 깨짐"

1. `@sunset/cms-blocks` URL builder 입력(`storageUuid/resource`) 확인
2. `NEXT_PUBLIC_CMS_SHELL=author` 적용 여부 확인
3. 리소스명 인코딩 정상화(중복 인코딩 방지) 확인
