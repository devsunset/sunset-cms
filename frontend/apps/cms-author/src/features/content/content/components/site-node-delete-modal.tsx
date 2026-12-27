'use client';

import { ModalShell } from '@/shared/components/ModalShell';
import { IconTrash, IconX } from '@/shared/components/ui-icons';

import { Button, Input } from '@sunset/ui';

export type NodeDeleteContext = Readonly<{
  id: number;
  name: string;
  url: string;
  descendantsCount: number;
  linkedContentsCount: number;
  deletable: boolean;
  reason: string | null;
}>;

export type SiteNodeDeleteModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  nodeDeleteContext: NodeDeleteContext | null;
  nodeDeleteConfirmText: string;
  setNodeDeleteConfirmText: (value: string) => void;
  deletePending: boolean;
  onConfirmDelete: () => void;
}>;

export function SiteNodeDeleteModal({
  open,
  onClose,
  nodeDeleteContext,
  nodeDeleteConfirmText,
  setNodeDeleteConfirmText,
  deletePending,
  onConfirmDelete,
}: SiteNodeDeleteModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabelledBy="site-node-delete-title"
      innerClassName="w-full max-w-lg"
    >
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
        <h3 id="site-node-delete-title" className="text-base font-semibold text-slate-900">
          사이트 노드 삭제 확인
        </h3>
        {nodeDeleteContext == null ? (
          <p className="mt-3 text-sm text-slate-500">확인 정보를 불러오는 중입니다.</p>
        ) : (
          <>
            <div className="mt-3 overflow-hidden rounded-md border border-slate-200 bg-white">
              <table className="w-full border-collapse text-sm text-slate-700">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <th
                      scope="row"
                      className="w-36 bg-slate-50 px-3 py-2 text-left font-medium text-slate-600"
                    >
                      대상 노드
                    </th>
                    <td className="px-3 py-2 font-semibold text-slate-900">{nodeDeleteContext.name}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th
                      scope="row"
                      className="bg-slate-50 px-3 py-2 text-left font-medium text-slate-600"
                    >
                      URL
                    </th>
                    <td className="px-3 py-2 font-semibold text-slate-900">{nodeDeleteContext.url}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th
                      scope="row"
                      className="bg-slate-50 px-3 py-2 text-left font-medium text-slate-600"
                    >
                      하위 노드 수
                    </th>
                    <td className="px-3 py-2 tabular-nums">{nodeDeleteContext.descendantsCount}</td>
                  </tr>
                  <tr>
                    <th
                      scope="row"
                      className="bg-slate-50 px-3 py-2 text-left font-medium text-slate-600"
                    >
                      연결 콘텐츠 수
                    </th>
                    <td className="px-3 py-2 tabular-nums">{nodeDeleteContext.linkedContentsCount}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {nodeDeleteContext.deletable ? (
              <>
                <p className="mt-3 text-sm text-slate-600">
                  삭제를 진행하려면 아래 입력란에 URL을 정확히 입력하세요.
                </p>
                <Input
                  className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                  value={nodeDeleteConfirmText}
                  onChange={(e) => setNodeDeleteConfirmText(e.target.value)}
                  placeholder={nodeDeleteContext.url}
                />
              </>
            ) : (
              <div
                role="alert"
                className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium leading-relaxed text-amber-900"
              >
                {nodeDeleteContext.reason ?? '현재 상태에서는 삭제할 수 없습니다.'}
              </div>
            )}
          </>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            <IconX />
            취소
          </Button>
          <Button
            variant="destructive"
            disabled={
              nodeDeleteContext == null
              || !nodeDeleteContext.deletable
              || deletePending
              || nodeDeleteConfirmText.trim() !== nodeDeleteContext.url.trim()
            }
            onClick={onConfirmDelete}
          >
            <IconTrash />
            삭제 실행
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
