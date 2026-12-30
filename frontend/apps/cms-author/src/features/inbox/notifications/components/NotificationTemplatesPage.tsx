'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { ExportReasonDialog } from '@/shared/components/ExportReasonDialog';
import { FormFieldLabel } from '@/shared/components/FieldLabel';
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { TableCellText } from '@/shared/components/TableCellText';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconDownloadArchive,
  IconPlus,
  IconTrash,
} from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import {
  exportReasonDialogTitle,
  runExportPost,
} from '@/shared/lib/export-download';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { apiFetchJson } from '@sunset/api-common';
import { Button, formatDateTimeDisplay, Input } from '@sunset/ui';

function sanitizeTemplateCode(input: string): string {
  return input.toUpperCase().replaceAll(/[^A-Z0-9_-]/g, '');
}

type TemplateResponse = Readonly<{
  id: number;
  /** 목록 조회 시 API가 SQL(ROW_NUMBER 등)으로 내려주는 표시 번호 */
  listNo?: number | null;
  templateCode: string;
  templateName: string;
  titleTpl: string;
  bodyTpl: string;
  emailTitleTpl?: string | null;
  emailBodyTpl?: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
}>;

type Draft = Readonly<{
  templateCode: string;
  templateName: string;
  titleTpl: string;
  bodyTpl: string;
  emailTitleTpl: string;
  emailBodyTpl: string;
}>;

const EMPTY_DRAFT: Draft = {
  templateCode: '',
  templateName: '',
  titleTpl: '',
  bodyTpl: '',
  emailTitleTpl: '',
  emailBodyTpl: '',
};

type CellProps = Readonly<{ row: TemplateResponse }>;
type TemplateNameCellProps = Readonly<{
  row: TemplateResponse;
  onSelect: (row: TemplateResponse) => void;
  interactive: boolean;
}>;

function TemplateCodeCell({ row }: CellProps) {
  return <TableCellText value={row.templateCode} mono />;
}

function TemplateNameCell({
  row,
  onSelect,
  interactive,
}: TemplateNameCellProps) {
  const displayName = row.templateName?.trim() ? row.templateName : '—';
  if (!interactive) {
    return (
      <span
        className="block max-w-full truncate text-left font-medium text-slate-800"
        title={displayName === '—' ? undefined : displayName}
      >
        {displayName}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="block max-w-full truncate text-left font-medium text-foreground underline decoration-foreground/40 underline-offset-2 hover:text-foreground"
      title={displayName === '—' ? undefined : displayName}
      onClick={() => onSelect(row)}
    >
      {displayName}
    </button>
  );
}

function TitleTplCell({ row }: CellProps) {
  return <TableCellText value={row.titleTpl} />;
}

function UpdatedAtCell({ row }: CellProps) {
  const t = formatDateTimeDisplay(row.updatedAt);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}

function CreatedAtCell({ row }: CellProps) {
  const t = formatDateTimeDisplay(row.createdAt);
  return (
    <span
      className="block max-w-full min-w-0 truncate whitespace-nowrap text-slate-600"
      title={t === '—' ? undefined : t}
    >
      {t}
    </span>
  );
}

function CreatedByCell({ row }: CellProps) {
  return <TableCellText value={row.createdBy ?? null} mono />;
}

function UpdatedByCell({ row }: CellProps) {
  return <TableCellText value={row.updatedBy ?? null} mono />;
}

type ActionCellProps = Readonly<{
  row: TemplateResponse;
  disabled: boolean;
  onDelete: (row: TemplateResponse) => void;
}>;

function ActionCell({ row, disabled, onDelete }: ActionCellProps) {
  return (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      disabled={disabled}
      onClick={() => onDelete(row)}
    >
      <IconTrash />
      삭제
    </Button>
  );
}

type ColumnsOptions = Readonly<{
  loading: boolean;
  onDelete: (row: TemplateResponse) => void;
  onSelect: (row: TemplateResponse) => void;
  /** 행 클릭(수정 모달) 가능 여부 — INBOX_TEMPLATE:UPDATE */
  canUpdate: boolean;
  /** 삭제 버튼 열 표시 여부 — INBOX_TEMPLATE:DELETE */
  canDelete: boolean;
}>;

function getTemplateColumns({
  loading,
  onDelete,
  onSelect,
  canUpdate,
  canDelete,
}: ColumnsOptions): SystemColumnDef<TemplateResponse>[] {
  const cols: SystemColumnDef<TemplateResponse>[] = [
    {
      id: 'no',
      header: 'No',
      size: 60,
      cell: (ctx) => <TableCellText value={ctx.row.original.listNo} />,
    },
    {
      accessorKey: 'templateCode',
      header: '템플릿 코드',
      size: 120,
      cell: (ctx) => <TemplateCodeCell row={ctx.row.original} />,
    },
    {
      accessorKey: 'templateName',
      header: '템플릿 명',
      size: 140,
      cell: (ctx) => (
        <TemplateNameCell
          row={ctx.row.original}
          onSelect={onSelect}
          interactive={canUpdate}
        />
      ),
    },
    {
      accessorKey: 'titleTpl',
      header: '제목 템플릿',
      size: 220,
      cell: (ctx) => <TitleTplCell row={ctx.row.original} />,
    },
    {
      accessorKey: 'createdBy',
      header: '생성자',
      size: 90,
      meta: { align: 'center' as const },
      cell: (ctx) => <CreatedByCell row={ctx.row.original} />,
    },
    {
      accessorKey: 'createdAt',
      header: '생성시간',
      size: 150,
      meta: { align: 'center' as const },
      cell: (ctx) => <CreatedAtCell row={ctx.row.original} />,
    },
    {
      accessorKey: 'updatedBy',
      header: '수정자',
      size: 90,
      meta: { align: 'center' as const },
      cell: (ctx) => <UpdatedByCell row={ctx.row.original} />,
    },
    {
      accessorKey: 'updatedAt',
      header: '수정시간',
      size: 150,
      meta: { align: 'center' as const },
      cell: (ctx) => <UpdatedAtCell row={ctx.row.original} />,
    },
  ];
  if (canDelete) {
    cols.push({
      id: 'actions',
      header: '관리',
      size: 86,
      meta: { align: 'center' as const },
      cell: (ctx) => (
        <ActionCell
          row={ctx.row.original}
          disabled={loading}
          onDelete={onDelete}
        />
      ),
    });
  }
  return cols;
}

export function NotificationTemplatesPage() {
  const { push: toast } = useToast();
  const setActions = useSystemAdminHeaderSetActions();
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'INBOX_TEMPLATE', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'INBOX_TEMPLATE', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'INBOX_TEMPLATE', 'DELETE');
  const canExport = canPermission(
    rbacSession,
    'INBOX_TEMPLATE',
    'EXPORT_EXCEL',
  );
  const [rows, setRows] = useState<readonly TemplateResponse[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('');
  const visibleRows = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (q.length === 0) return rows;
    return rows.filter(
      (r) =>
        (r.templateCode ?? '').toLowerCase().includes(q) ||
        (r.templateName ?? '').toLowerCase().includes(q),
    );
  }, [keyword, rows]);
  const [loading, setLoading] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [exportOpen, setExportOpen] = useState<'all' | null>(null);

  const isEditingMode = selectedCode != null;
  const draftCode = draft.templateCode.trim();
  const duplicateCode =
    !isEditingMode &&
    draftCode.length > 0 &&
    rows.some((r) => r.templateCode === draftCode);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiFetchJson<TemplateResponse[]>(
        '/api/admin/system/templates',
      );
      if (!r.success || r.data == null) {
        setListError('템플릿 목록을 불러오지 못했습니다.');
        toast({
          title: '템플릿 목록을 불러오지 못했습니다',
          description: r.message ?? '요청이 실패했습니다.',
          variant: 'destructive',
        });
        return;
      }
      setListError(null);
      setRows(
        (Array.isArray(r.data) ? r.data : []).map((row) => ({
          ...row,
          templateCode: row.templateCode ?? '',
          templateName: row.templateName ?? '',
          titleTpl: row.titleTpl ?? '',
          bodyTpl: row.bodyTpl ?? '',
        })),
      );
    } catch (e) {
      setListError('템플릿 목록을 불러오지 못했습니다.');
      toast({
        title: '템플릿 목록을 불러오지 못했습니다',
        description: e instanceof Error ? e.message : '네트워크 오류',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const deleteTemplate = useCallback(
    async (row: TemplateResponse) => {
      if (!canDelete) return;
      const ok = await confirmAction(
        `템플릿을 삭제하시겠습니까?\n대상: ${row.templateCode}`,
      );
      if (!ok) return;

      setLoading(true);
      try {
        const r = await apiFetchJson<boolean>(
          `/api/admin/system/templates/${encodeURIComponent(row.templateCode)}`,
          {
            method: 'DELETE',
          },
        );
        if (!r.success) {
          toast({
            title: '삭제에 실패했습니다',
            description: r.message ?? '요청이 실패했습니다.',
            variant: 'destructive',
          });
          return;
        }
        toast({ title: '삭제했습니다', variant: 'success' });
        setSelectedCode((prev) => (prev === row.templateCode ? null : prev));
        setDraft((prev) =>
          prev.templateCode.trim() === row.templateCode ? EMPTY_DRAFT : prev,
        );
        setModalOpen(false);
        await load();
      } catch (e) {
        toast({
          title: '삭제에 실패했습니다',
          description: e instanceof Error ? e.message : '네트워크 오류',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    },
    [canDelete, load, toast],
  );

  const onSelect = useCallback((row: TemplateResponse) => {
    setSelectedCode(row.templateCode);
    setDraft({
      templateCode: row.templateCode,
      templateName: row.templateName,
      titleTpl: row.titleTpl,
      bodyTpl: row.bodyTpl,
      emailTitleTpl: row.emailTitleTpl ?? '',
      emailBodyTpl: row.emailBodyTpl ?? '',
    });
    setModalOpen(true);
  }, []);

  const columns = useMemo(
    () =>
      getTemplateColumns({
        loading,
        onDelete: (row) => void deleteTemplate(row),
        onSelect,
        canUpdate,
        canDelete,
      }),
    [canUpdate, canDelete, deleteTemplate, loading, onSelect],
  );

  const canSubmit = useMemo(() => {
    if (draft.templateCode.trim().length === 0) return false;
    if (draft.templateName.trim().length === 0) return false;
    if (draft.titleTpl.trim().length === 0) return false;
    if (draft.bodyTpl.trim().length === 0) return false;
    if (duplicateCode) return false;
    return true;
  }, [draft, duplicateCode]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!canExport) {
      setActions(null);
      return;
    }
    setActions(
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="rounded-lg"
        disabled={loading}
        onClick={() => setExportOpen('all')}
      >
        <IconDownloadArchive />
        전체 다운로드
      </Button>,
    );
    return () => setActions(null);
  }, [canExport, loading, setActions]);

  const openCreateModal = () => {
    setSelectedCode(null);
    setDraft(EMPTY_DRAFT);
    setModalOpen(true);
  };

  let emptyAction: ReactNode = null;
  if (keyword.trim().length > 0) {
    emptyAction = (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setKeyword('')}
      >
        검색 초기화
      </Button>
    );
  } else if (canCreate) {
    emptyAction = (
      <Button type="button" size="sm" onClick={openCreateModal}>
        템플릿 생성
      </Button>
    );
  }

  const closeModal = () => {
    setModalOpen(false);
  };

  const submit = async () => {
    if (!(isEditingMode ? canUpdate : canCreate)) return;
    if (!canSubmit) {
      if (duplicateCode) {
        toast({
          title: '저장할 수 없습니다',
          description:
            '이미 존재하는 템플릿 코드입니다. 삭제 후 다시 생성하세요.',
          variant: 'warning',
        });
      }
      return;
    }
    setLoading(true);
    try {
      const code = draftCode;
      const r = await apiFetchJson<boolean>(
        `/api/admin/system/templates/${encodeURIComponent(code)}`,
        {
          method: isEditingMode ? 'PUT' : 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            templateName: draft.templateName.trim(),
            titleTpl: draft.titleTpl,
            bodyTpl: draft.bodyTpl,
            emailTitleTpl:
              draft.emailTitleTpl.trim().length > 0
                ? draft.emailTitleTpl
                : null,
            emailBodyTpl:
              draft.emailBodyTpl.trim().length > 0 ? draft.emailBodyTpl : null,
          }),
        },
      );
      if (!r.success) {
        toast({
          title: '저장에 실패했습니다',
          description: r.message ?? '요청이 실패했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '저장했습니다', variant: 'success' });
      setDraft(EMPTY_DRAFT);
      setSelectedCode(null);
      setModalOpen(false);
      await load();
    } catch (e) {
      toast({
        title: '저장에 실패했습니다',
        description: e instanceof Error ? e.message : '네트워크 오류',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const canSaveCurrent = isEditingMode ? canUpdate : canCreate;

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              알림 템플릿 관리
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              인박스용 제목·본문과 별도로 메일 전용 템플릿을 둘 수 있습니다.
              비우면 메일도 인앱과 동일한 치환 결과로 발송됩니다.{' '}
              <span className="font-mono">${'{key}'}</span> 치환은 동일합니다.
            </p>
          </div>
          {canCreate ? (
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              disabled={loading}
              onClick={openCreateModal}
            >
              <IconPlus />
              템플릿 생성
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full max-w-xs">
          <Input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="템플릿 코드·이름 검색"
            aria-label="템플릿 검색"
            className="h-9"
          />
        </div>
        <p className="text-sm text-slate-600" aria-live="polite">
          총{' '}
          <span className="font-semibold text-slate-800">
            {visibleRows.length}
          </span>
          건{keyword.trim().length > 0 ? ` (전체 ${rows.length}건 중)` : null}
        </p>
      </div>

      <SystemDataTable
        data={visibleRows}
        columns={columns}
        getRowId={(r) => r.templateCode}
        loading={loading}
        error={listError}
        onRetry={() => void load()}
        emptyLabel={
          keyword.trim().length > 0
            ? '검색 조건에 맞는 템플릿이 없습니다.'
            : '템플릿이 없습니다.'
        }
        emptyDescription="알림 발송에 쓸 제목·본문 틀을 만들어 두면 재사용할 수 있습니다."
        emptyAction={emptyAction}
      />

      <ModalShell
        open={modalOpen}
        ariaLabelledBy="tmpl-modal-title"
        onClose={closeModal}
      >
        <div className="flex max-h-[82vh] w-[min(100vw-2rem,52rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <h2
                id="tmpl-modal-title"
                className="truncate text-sm font-semibold text-slate-900"
              >
                {isEditingMode ? '알림 템플릿 수정' : '알림 템플릿 생성'}
              </h2>
              <p
                className="mt-1 truncate text-xs text-slate-500"
                title={draftCode.length > 0 ? draftCode : undefined}
              >
                {draftCode.length > 0 ? `코드: ${draftCode}` : ' '}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeModal}
            >
              닫기
            </Button>
          </div>

          <div className="min-h-0 min-w-0 flex-1 scroll-pb-8 space-y-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-8">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="tmpl-code" className="block">
                  <FormFieldLabel
                    required
                    className="text-xs font-medium text-slate-600"
                  >
                    템플릿 코드
                  </FormFieldLabel>
                </label>
                <Input
                  id="tmpl-code"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  value={draft.templateCode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      templateCode: sanitizeTemplateCode(e.target.value),
                    }))
                  }
                  placeholder="예: APPROVAL_REQUESTED"
                  autoCapitalize="characters"
                  inputMode="text"
                  spellCheck={false}
                  required
                  readOnly={isEditingMode}
                  disabled={isEditingMode}
                />
                {isEditingMode ? (
                  <output
                    className="mt-1 block text-xs text-slate-500"
                    aria-live="polite"
                  >
                    템플릿 코드는 생성 후 변경할 수 없습니다.
                  </output>
                ) : null}
                {isEditingMode ? null : (
                  <output
                    className="mt-1 block text-xs text-slate-500"
                    aria-live="polite"
                  >
                    영문 대문자·숫자·밑줄(_)·하이픈(-)만 사용할 수 있습니다.
                  </output>
                )}
                {duplicateCode ? (
                  <output
                    className="mt-1 block text-xs text-amber-700"
                    aria-live="polite"
                  >
                    이미 존재하는 템플릿 코드입니다. 저장할 수 없습니다.
                  </output>
                ) : null}
              </div>
              <div className="space-y-2">
                <label htmlFor="tmpl-name" className="block">
                  <FormFieldLabel
                    required
                    className="text-xs font-medium text-slate-600"
                  >
                    템플릿 명
                  </FormFieldLabel>
                </label>
                <Input
                  id="tmpl-name"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  value={draft.templateName}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, templateName: e.target.value }))
                  }
                  placeholder="예: 결재 요청"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="tmpl-title" className="block">
                  <FormFieldLabel
                    required
                    className="text-xs font-medium text-slate-600"
                  >
                    제목 템플릿
                  </FormFieldLabel>
                </label>
                <Input
                  id="tmpl-title"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  value={draft.titleTpl}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, titleTpl: e.target.value }))
                  }
                  placeholder="${sender}님이 결재를 요청했습니다"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="tmpl-body" className="block">
                  <FormFieldLabel
                    required
                    className="text-xs font-medium text-slate-600"
                  >
                    본문 템플릿
                  </FormFieldLabel>
                </label>
                <textarea
                  id="tmpl-body"
                  className="w-full resize-y rounded-md border border-slate-200 px-3 py-2 font-mono text-xs leading-relaxed"
                  rows={8}
                  value={draft.bodyTpl}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, bodyTpl: e.target.value }))
                  }
                  placeholder="내용: ${title}\n링크: ${linkLabel}"
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="tmpl-email-title" className="block">
                  <FormFieldLabel className="text-xs font-medium text-slate-600">
                    메일 제목 템플릿 (선택)
                  </FormFieldLabel>
                </label>
                <Input
                  id="tmpl-email-title"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  value={draft.emailTitleTpl}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, emailTitleTpl: e.target.value }))
                  }
                  placeholder="비우면 인앱 제목과 동일한 렌더 결과로 메일 제목 발송"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="tmpl-email-body" className="block">
                  <FormFieldLabel className="text-xs font-medium text-slate-600">
                    메일 본문 템플릿 (선택)
                  </FormFieldLabel>
                </label>
                <textarea
                  id="tmpl-email-body"
                  className="w-full resize-y rounded-md border border-slate-200 px-3 py-2 font-mono text-xs leading-relaxed"
                  rows={6}
                  value={draft.emailBodyTpl}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, emailBodyTpl: e.target.value }))
                  }
                  placeholder="비우면 인앱 본문과 동일한 렌더 결과로 메일 본문 발송"
                />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 px-4 py-3">
            {canCreate || canUpdate || canDelete ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => {
                    if (isEditingMode) {
                      const row = rows.find(
                        (r) => r.templateCode === selectedCode,
                      );
                      if (row) {
                        setDraft({
                          templateCode: row.templateCode,
                          templateName: row.templateName,
                          titleTpl: row.titleTpl,
                          bodyTpl: row.bodyTpl,
                          emailTitleTpl: row.emailTitleTpl ?? '',
                          emailBodyTpl: row.emailBodyTpl ?? '',
                        });
                      }
                      return;
                    }
                    setDraft(EMPTY_DRAFT);
                  }}
                >
                  초기화
                </Button>
                {canDelete && isEditingMode ? (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={loading}
                    onClick={() => {
                      const row = rows.find(
                        (r) => r.templateCode === selectedCode,
                      );
                      if (!row) return;
                      void deleteTemplate(row);
                    }}
                  >
                    <IconTrash />
                    삭제
                  </Button>
                ) : null}
                {canSaveCurrent ? (
                  <Button
                    type="button"
                    disabled={!canSubmit || loading}
                    onClick={() => void submit()}
                  >
                    저장
                  </Button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </ModalShell>

      <ExportReasonDialog
        open={exportOpen != null}
        title={exportReasonDialogTitle(exportOpen)}
        thresholdHint="설정된 건수 임계값 이상이면 CSV, 미만이면 XLSX로 제공됩니다."
        onClose={() => setExportOpen(null)}
        onConfirm={async (reason) => {
          if (exportOpen == null) return;
          try {
            await runExportPost('/api/admin/system/templates/export', {
              reason,
              mode: 'FILTERED_ALL',
            });
          } catch (e) {
            toast({
              title: '다운로드에 실패했습니다',
              description: e instanceof Error ? e.message : '요청 실패',
              variant: 'destructive',
            });
          }
        }}
      />
    </div>
  );
}
