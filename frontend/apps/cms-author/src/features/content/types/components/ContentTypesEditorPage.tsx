'use client';

import { Suspense, useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import {
  CONTENT_TYPES_EDITOR_PALETTE_ORDER_STORAGE_KEY,
  ContentStudioWorkspace,
} from '@/features/content/studio/components/ContentStudioWorkspace';
import {
  studioBlocksToTemplateWrites,
  templateBlocksToStudioBlocks,
} from '@/features/content/types/lib/map-template-blocks';
import type { ContentTypesDetail } from '@/features/content/types/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { type ToastInput, useToast } from '@/shared/components/toast/ToastProvider';
import { IconChevronDown, IconChevronUp, IconSave } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import { DuplicateContentTypeFromQuery } from './DuplicateContentTypeFromQuery';

import { apiFetchJson } from '@sunset/api-common';
import { type StudioBlock } from '@sunset/cms-blocks';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  Input,
  Label,
  Select,
} from '@sunset/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

const STATUS_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'DRAFT', label: '초안' },
  { value: 'ACTIVE', label: '활성' },
  { value: 'INACTIVE', label: '비활성' },
];

type ContentTypesEditorPageProps = Readonly<{
  contentTypeId?: number;
}>;

function requireMetaOrToast(
  args: Readonly<{
    name: string;
    description: string;
    toast: (input: ToastInput) => void;
  }>,
): { ok: true; name: string; description: string } | { ok: false } {
  const trimmedName = args.name.trim();
  if (trimmedName.length === 0) {
    args.toast({ title: '이름은 필수입니다.', variant: 'warning' });
    return { ok: false };
  }
  const trimmedDesc = args.description.trim();
  if (trimmedDesc.length === 0) {
    args.toast({ title: '설명은 필수입니다.', variant: 'warning' });
    return { ok: false };
  }
  return { ok: true, name: trimmedName, description: trimmedDesc };
}

function editLoadState(args: Readonly<{
  isEdit: boolean;
  isLoading: boolean;
  isError: boolean;
  loadError: unknown;
  detail: ContentTypesDetail | undefined;
}>) {
  if (!args.isEdit) {
    return null;
  }
  if (args.isLoading) {
    return <p className="text-sm text-slate-600">불러오는 중…</p>;
  }
  if (args.isError) {
    const msg =
      args.loadError instanceof Error ? args.loadError.message : '유형을 불러오지 못했습니다.';
    return <p className="text-sm text-red-700">{msg}</p>;
  }
  if (args.detail == null) {
    return <p className="text-sm text-red-700">유형을 찾을 수 없습니다.</p>;
  }
  return null;
}

export default function ContentTypesEditorPage({ contentTypeId }: ContentTypesEditorPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'CONTENT_TEMPLATE', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'CONTENT_TEMPLATE', 'UPDATE');
  const [isPending, startTransition] = useTransition();
  useTransitionGlobalLoading(isPending);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [studioBlocks, setStudioBlocks] = useState<StudioBlock[]>([]);
  const [metaPanelOpen, setMetaPanelOpen] = useState(true);
  const appliedDetailIdRef = useRef<number | null>(null);

  const isEdit = contentTypeId != null && contentTypeId > 0;
  const canSaveContentType = isEdit ? canUpdate : canCreate;

  const {
    data: detail,
    isLoading,
    isError,
    error: loadError,
  } = useQuery({
    queryKey: ['content-types', contentTypeId],
    queryFn: async () => {
      const res = await apiFetchJson<ContentTypesDetail>(`/api/admin/content/types/${contentTypeId}`);
      if (!res.success || res.data == null) {
        throw new Error(res.message ?? '유형을 불러오지 못했습니다.');
      }
      return res.data;
    },
    enabled: isEdit,
  });

  useEffect(() => {
    if (!isEdit || detail == null) {
      return;
    }
    if (appliedDetailIdRef.current === detail.id) {
      return;
    }
    appliedDetailIdRef.current = detail.id;
    setName(detail.name);
    setDescription(detail.description ?? '');
    setStatus(detail.status);
    setStudioBlocks(templateBlocksToStudioBlocks(detail.blocks));
  }, [isEdit, detail]);

  const saveEdit = useCallback(
    async (args: { id: number; body: { name: string; description: string | null; status: string; blocks: unknown[] } }) => {
      const res = await runWithGlobalLoading(() =>
        apiFetchJson<ContentTypesDetail>(`/api/admin/content/types/${args.id}`, {
          method: 'PUT',
          body: JSON.stringify(args.body),
        }),
      );
      if (!res.success) {
        toast({ title: res.message ?? '저장 실패', variant: 'destructive' });
        return false;
      }
      await queryClient.invalidateQueries({ queryKey: ['content-types'] });
      await queryClient.invalidateQueries({ queryKey: ['content-types', args.id] });
      toast({ title: '저장되었습니다.', variant: 'success' });
      router.refresh();
      return true;
    },
    [queryClient, router, toast],
  );

  const saveCreate = useCallback(
    async (args: { body: { name: string; description: string | null; status: string; blocks: unknown[] } }) => {
      const res = await runWithGlobalLoading(() =>
        apiFetchJson<ContentTypesDetail>('/api/admin/content/types', {
          method: 'POST',
          body: JSON.stringify(args.body),
        }),
      );
      if (!res.success || res.data == null) {
        toast({ title: res.message ?? '등록 실패', variant: 'destructive' });
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['content-types'] });
      toast({ title: '등록되었습니다.', variant: 'success' });
      router.replace(`/admin/content/types/${res.data.id}`);
      router.refresh();
    },
    [queryClient, router, toast],
  );

  const save = useCallback(async () => {
    if (!canSaveContentType) {
      toast({ title: '저장 권한이 없습니다.', variant: 'warning' });
      return;
    }
    const title = isEdit ? '유형을 저장할까요?' : '새 유형을 등록할까요?';
    if (!(await confirmAction(title))) {
      return;
    }
    const validated = requireMetaOrToast({ name, description, toast });
    if (!validated.ok) {
      return;
    }

    startTransition(async () => {
      const body = {
        name: validated.name,
        description: validated.description,
        status,
        blocks: studioBlocksToTemplateWrites(studioBlocks),
      };

      if (isEdit) {
        if (contentTypeId == null) {
          toast({ title: '유형을 찾을 수 없습니다.', variant: 'destructive' });
          return;
        }
        await saveEdit({ id: contentTypeId, body });
        return;
      }

      await saveCreate({ body });
    });
  }, [
    contentTypeId,
    description,
    isEdit,
    name,
    saveCreate,
    saveEdit,
    status,
    studioBlocks,
    toast,
    canSaveContentType,
  ]);

  const loadState = editLoadState({ isEdit, isLoading, isError, loadError, detail });
  if (loadState != null) {
    return loadState;
  }

  const historyKey = isEdit ? `content-types-edit-${contentTypeId}` : 'content-types-new';

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4">
      {isEdit ? null : (
        <Suspense fallback={null}>
          <DuplicateContentTypeFromQuery
            setName={setName}
            setDescription={setDescription}
            setStatus={setStatus}
            setStudioBlocks={setStudioBlocks}
          />
        </Suspense>
      )}
      <Card className="min-w-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
          <CardTitle className="min-w-0 text-base [word-break:keep-all]">
            {isEdit ? '콘텐츠 유형 편집' : '콘텐츠 유형 등록'}
          </CardTitle>
          <button
            type="button"
            className={cn(
              'inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700',
              'transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300',
            )}
            aria-expanded={metaPanelOpen}
            aria-controls="content-type-meta-panel"
            aria-label={metaPanelOpen ? '유형 정보 접기' : '유형 정보 펼치기'}
            onClick={() => {
              setMetaPanelOpen((v) => !v);
            }}
          >
            {metaPanelOpen ? (
              <IconChevronUp className="h-4 w-4" aria-hidden />
            ) : (
              <IconChevronDown className="h-4 w-4" aria-hidden />
            )}
          </button>
        </CardHeader>
        {metaPanelOpen ? (
          <CardContent id="content-type-meta-panel" className="grid min-w-0 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="ct-name">
                이름 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="ct-name"
                required
                aria-required="true"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="표시 이름"
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="ct-status">상태</Label>
              <Select
                id="ct-status"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUS_OPTIONS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <Label htmlFor="ct-desc">
                설명 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="ct-desc"
                required
                aria-required="true"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="설명을 입력하세요"
              />
            </div>
          </CardContent>
        ) : null}
      </Card>

      <ContentStudioWorkspace
        openBlockEditorOnAdd={false}
        paletteOrderStorageKey={CONTENT_TYPES_EDITOR_PALETTE_ORDER_STORAGE_KEY}
        contentStudioHistoryKey={historyKey}
        blocks={studioBlocks}
        setBlocks={setStudioBlocks}
        canvasFooterActions={
          canSaveContentType ? (
            <Button type="button" className="h-9 shrink-0" disabled={isPending} onClick={() => void save()}>
              {isPending ? (
                '처리 중...'
              ) : (
                <>
                  <IconSave className="mr-1 h-4 w-4" />
                  저장
                </>
              )}
            </Button>
          ) : null
        }
      />
    </div>
  );
}
