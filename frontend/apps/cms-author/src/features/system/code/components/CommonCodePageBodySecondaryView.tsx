'use client';

import { CODE_VALUE_MAX_LEN } from '@/features/system/code/lib/common-code-page-constants';
import { FormFieldLabel } from '@/shared/components/FieldLabel';
import { ModalShell } from '@/shared/components/ModalShell';
import {
  IconPlus,
  IconSave,
  IconTrash,
  IconX,
} from '@/shared/components/UiIcons';

import { useCommonCodePageBodyModel } from './useCommonCodePageBodyModel';

import { Button, Input, Select } from '@sunset/ui';

type CommonCodePageBodySecondaryViewProps = Readonly<{
  model: ReturnType<typeof useCommonCodePageBodyModel>;
}>;

export function CommonCodePageBodySecondaryView({
  model,
}: CommonCodePageBodySecondaryViewProps) {
  const {
    canDelete,
    isSuperAdmin,
    patchGroupMutation,
    createItemMutation,
    patchItemMutation,
    deleteGroupMutation,
    deleteItemMutation,
    createItemOpen,
    itemDraft,
    setItemDraft,
    closeCreateItemModal,
    editGroupOpen,
    groupEditDraft,
    setGroupEditDraft,
    closeEditGroupModal,
    editItemOpen,
    itemEditDraft,
    setItemEditDraft,
    closeEditItemModal,
    onCreateItem,
    onSaveGroupEdit,
    onSaveItemEdit,
    onDeleteGroupEdit,
    onDeleteItemEdit,
  } = model;
  return (
    <>
      <ModalShell
        open={createItemOpen}
        onClose={closeCreateItemModal}
        ariaLabelledBy="cci-create-title"
        innerClassName="w-[min(100vw-2rem,44rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="cci-create-title"
            className="text-base font-semibold text-slate-900"
          >
            코드 등록
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>코드</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 font-mono text-sm uppercase"
                autoComplete="off"
                spellCheck={false}
                maxLength={CODE_VALUE_MAX_LEN}
                placeholder="예: AREA_CODE"
                value={itemDraft.code}
                onChange={(e) => {
                  const v = e.target.value
                    .toUpperCase()
                    .replaceAll(/[^A-Z_]/g, '')
                    .slice(0, CODE_VALUE_MAX_LEN);
                  setItemDraft((p) => ({ ...p, code: v }));
                }}
              />
              <span className="text-[11px] text-slate-500">
                영문 대문자와 _ 만 입력됩니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>이름</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.name}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, name: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.description}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, description: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={itemDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setItemDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 1</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr1}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr1: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 2</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr2}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr2: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 3</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr3}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr3: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 4</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr4}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr4: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 5</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr5}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr5: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 6</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr6}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr6: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 7</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemDraft.attr7}
                onChange={(e) =>
                  setItemDraft((p) => ({ ...p, attr7: e.target.value }))
                }
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeCreateItemModal}
            >
              <IconX />
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onCreateItem}
              disabled={createItemMutation.isPending}
            >
              <IconPlus />
              등록
            </Button>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={editGroupOpen}
        onClose={closeEditGroupModal}
        ariaLabelledBy="ccg-edit-title"
        innerClassName="w-[min(100vw-2rem,36rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="ccg-edit-title"
            className="text-base font-semibold text-slate-900"
          >
            그룹 수정
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>그룹 키</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-sm text-slate-700 uppercase"
                readOnly
                autoComplete="off"
                spellCheck={false}
                value={groupEditDraft.groupKey}
                title="그룹 키는 수정할 수 없습니다"
              />
              <span className="text-[11px] text-slate-500">
                등록 시 지정한 키는 변경할 수 없습니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>그룹명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupEditDraft.groupName}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    groupName: e.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={groupEditDraft.description}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={groupEditDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">코드 구분</span>
              <Select
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={groupEditDraft.codeDivision}
                onChange={(e) =>
                  setGroupEditDraft((p) => ({
                    ...p,
                    codeDivision: e.target.value as typeof p.codeDivision,
                  }))
                }
              >
                <option value="GENERAL">일반</option>
                <option value="CONTENT_TYPE">콘텐츠 분류</option>
                <option value="SYSTEM" hidden={!isSuperAdmin}>
                  시스템 전용
                </option>
              </Select>
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {canDelete ? (
              <Button
                type="button"
                variant="destructive"
                className="rounded-lg"
                onClick={onDeleteGroupEdit}
                disabled={deleteGroupMutation.isPending}
              >
                <IconTrash className="mr-1" />
                삭제
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeEditGroupModal}
            >
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onSaveGroupEdit}
              disabled={patchGroupMutation.isPending}
            >
              <IconSave className="mr-1" />
              저장
            </Button>
          </div>
        </div>
      </ModalShell>

      <ModalShell
        open={editItemOpen}
        onClose={closeEditItemModal}
        ariaLabelledBy="cci-edit-title"
        innerClassName="w-[min(100vw-2rem,44rem)] max-w-[calc(100vw-2rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="cci-edit-title"
            className="text-base font-semibold text-slate-900"
          >
            코드 수정
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>코드</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-sm text-slate-700 uppercase"
                readOnly
                autoComplete="off"
                spellCheck={false}
                value={itemEditDraft.code}
                title="코드 값은 수정할 수 없습니다"
              />
              <span className="text-[11px] text-slate-500">
                등록 시 지정한 코드는 변경할 수 없습니다.
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <FormFieldLabel required>이름</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.name}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, name: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <FormFieldLabel required>설명</FormFieldLabel>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.description}
                onChange={(e) =>
                  setItemEditDraft((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs text-slate-600">사용 여부</span>
              <Select
                className="max-w-[12rem] rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                value={itemEditDraft.enabled ? 'true' : 'false'}
                onChange={(e) =>
                  setItemEditDraft((p) => ({
                    ...p,
                    enabled: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">사용</option>
                <option value="false">미사용</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 1</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr1}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr1: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 2</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr2}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr2: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 3</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr3}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr3: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 4</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr4}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr4: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 5</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr5}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr5: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 6</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr6}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr6: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-600">확장값 7</span>
              <Input
                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
                value={itemEditDraft.attr7}
                onChange={(e) =>
                  setItemEditDraft((p) => ({ ...p, attr7: e.target.value }))
                }
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {canDelete ? (
              <Button
                type="button"
                variant="destructive"
                className="rounded-lg"
                onClick={onDeleteItemEdit}
                disabled={deleteItemMutation.isPending}
              >
                <IconTrash className="mr-1" />
                삭제
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={closeEditItemModal}
            >
              취소
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              onClick={onSaveItemEdit}
              disabled={patchItemMutation.isPending}
            >
              <IconSave className="mr-1" />
              저장
            </Button>
          </div>
        </div>
      </ModalShell>
    </>
  );
}
