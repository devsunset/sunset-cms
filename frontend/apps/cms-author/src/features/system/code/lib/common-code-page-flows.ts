import {
  CODE_VALUE_PATTERN,
  GROUP_KEY_VALUE_PATTERN,
} from '@/features/system/code/lib/common-code-page-constants';
import type {
  CommonCodeGroupDraft,
  CommonCodeGroupResponse,
  CommonCodeItemDraft,
  CommonCodeItemResponse,
} from '@/features/system/code/types';

import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';

/** 슈퍼관리자 + 검색 비어 있을 때만: 드래그는 로컬만, 저장은「순서 저장」 */
export function handleGroupDragEnd(args: Readonly<{
  e: DragEndEvent;
  dragEnabled: boolean;
  sortGroups: CommonCodeGroupResponse[];
  setSortGroups: (next: CommonCodeGroupResponse[]) => void;
}>) {
  const { active, over } = args.e;
  if (over == null || active.id === over.id || !args.dragEnabled) return;
  const oldIndex = args.sortGroups.findIndex((x) => x.id === active.id);
  const newIndex = args.sortGroups.findIndex((x) => x.id === over.id);
  if (oldIndex < 0 || newIndex < 0) return;
  args.setSortGroups(arrayMove(args.sortGroups, oldIndex, newIndex));
}

/** 코드 목록만: 드래그 시 로컬 순서만 갱신하고, 저장은「순서 저장」버튼에서 수행 */
export function handleItemDragEnd(args: Readonly<{
  e: DragEndEvent;
  dragEnabled: boolean;
  sortItems: CommonCodeItemResponse[];
  setSortItems: (next: CommonCodeItemResponse[]) => void;
}>) {
  const { active, over } = args.e;
  if (over == null || active.id === over.id || !args.dragEnabled) return;
  const oldIndex = args.sortItems.findIndex((x) => x.id === active.id);
  const newIndex = args.sortItems.findIndex((x) => x.id === over.id);
  if (oldIndex < 0 || newIndex < 0) return;
  args.setSortItems(arrayMove(args.sortItems, oldIndex, newIndex));
}

export async function createGroupFlow(args: Readonly<{
  canCreate: boolean;
  draft: CommonCodeGroupDraft;
  confirm: (message: string) => Promise<boolean>;
  mutateAsync: (body: Readonly<{
    groupKey: string;
    groupName: string;
    description: string;
    enabled: boolean;
    codeDivision: 'GENERAL' | 'CONTENT_TYPE' | 'SYSTEM';
  }>) => Promise<CommonCodeGroupResponse>;
  onWarn: (title: string, description: string) => void;
  onSuccess: (g: CommonCodeGroupResponse) => void;
  onError: (err: unknown) => void;
}>) {
  if (!args.canCreate) return;
  const groupKey = args.draft.groupKey.trim().toUpperCase();
  const groupName = args.draft.groupName.trim();
  const description = args.draft.description.trim();
  if (groupKey.length === 0 || groupName.length === 0 || description.length === 0) {
    args.onWarn('입력 확인', '그룹 키, 그룹명, 설명은 필수입니다.');
    return;
  }
  if (!GROUP_KEY_VALUE_PATTERN.test(groupKey)) {
    args.onWarn('입력 확인', '그룹 키는 영문 대문자와 _ 만 사용할 수 있습니다. (예: AREA_CODE)');
    return;
  }
  const ok = await args.confirm(`그룹을 생성하시겠습니까?\n그룹 키: ${groupKey}\n그룹명: ${groupName}`);
  if (!ok) return;
  try {
    const g = await args.mutateAsync({
      groupKey,
      groupName,
      description,
      enabled: args.draft.enabled,
      codeDivision: args.draft.codeDivision,
    });
    args.onSuccess(g);
  } catch (e) {
    args.onError(e);
  }
}

export async function createItemFlow(args: Readonly<{
  canCreate: boolean;
  selectedGroupId: number | null;
  parentId: number | null;
  draft: CommonCodeItemDraft;
  confirm: (message: string) => Promise<boolean>;
  mutateAsync: (body: Readonly<{
    groupId: number;
    parentId: number | null;
    code: string;
    name: string;
    description: string;
    enabled: boolean;
    systemOnly: boolean;
    attr1: string | null;
    attr2: string | null;
    attr3: string | null;
    attr4: string | null;
    attr5: string | null;
    attr6: string | null;
    attr7: string | null;
  }>) => Promise<CommonCodeItemResponse>;
  onWarn: (title: string, description: string) => void;
  onSuccess: () => void;
  onError: (err: unknown) => void;
}>) {
  if (!args.canCreate || args.selectedGroupId == null) return;
  const code = args.draft.code.trim().toUpperCase();
  const name = args.draft.name.trim();
  const description = args.draft.description.trim();
  if (code.length === 0 || name.length === 0 || description.length === 0) {
    args.onWarn('입력 확인', '코드, 이름, 설명은 필수입니다.');
    return;
  }
  if (!CODE_VALUE_PATTERN.test(code)) {
    args.onWarn('입력 확인', '코드는 대문자 영문과 _만 허용됩니다. (예: AREA_CODE)');
    return;
  }
  const ok = await args.confirm(`코드를 생성하시겠습니까?\n코드: ${code}\n이름: ${name}`);
  if (!ok) return;
  try {
    await args.mutateAsync({
      groupId: args.selectedGroupId,
      parentId: args.parentId,
      code,
      name,
      description,
      enabled: args.draft.enabled,
      systemOnly: false,
      attr1: args.draft.attr1.trim() || null,
      attr2: args.draft.attr2.trim() || null,
      attr3: args.draft.attr3.trim() || null,
      attr4: args.draft.attr4.trim() || null,
      attr5: args.draft.attr5.trim() || null,
      attr6: args.draft.attr6.trim() || null,
      attr7: args.draft.attr7.trim() || null,
    });
    args.onSuccess();
  } catch (e) {
    args.onError(e);
  }
}

export async function editGroupFlow(args: Readonly<{
  canUpdate: boolean;
  id: number;
  draft: CommonCodeGroupDraft;
  confirm: (message: string) => Promise<boolean>;
  mutateAsync: (vars: Readonly<{ id: number; body: Record<string, unknown> }>) => Promise<CommonCodeGroupResponse>;
  onWarn: (title: string, description: string) => void;
  onSuccess: () => void;
  onError: (err: unknown) => void;
}>) {
  if (!args.canUpdate) return;
  const groupName = args.draft.groupName.trim();
  const description = args.draft.description.trim();
  if (groupName.length === 0 || description.length === 0) {
    args.onWarn('입력 확인', '그룹명, 설명은 필수입니다.');
    return;
  }
  const ok = await args.confirm('그룹 정보를 저장하시겠습니까?');
  if (!ok) return;
  try {
    await args.mutateAsync({
      id: args.id,
      body: {
        groupName,
        description,
        enabled: args.draft.enabled,
        codeDivision: args.draft.codeDivision,
      },
    });
    args.onSuccess();
  } catch (e) {
    args.onError(e);
  }
}

export async function editItemFlow(args: Readonly<{
  canUpdate: boolean;
  id: number;
  draft: CommonCodeItemDraft;
  confirm: (message: string) => Promise<boolean>;
  mutateAsync: (vars: Readonly<{ id: number; body: Record<string, unknown> }>) => Promise<CommonCodeItemResponse>;
  onWarn: (title: string, description: string) => void;
  onSuccess: () => void;
  onError: (err: unknown) => void;
}>) {
  if (!args.canUpdate) return;
  const name = args.draft.name.trim();
  const description = args.draft.description.trim();
  if (name.length === 0 || description.length === 0) {
    args.onWarn('입력 확인', '이름, 설명은 필수입니다.');
    return;
  }
  const ok = await args.confirm('코드 정보를 저장하시겠습니까?');
  if (!ok) return;
  try {
    await args.mutateAsync({
      id: args.id,
      body: {
        name,
        description,
        enabled: args.draft.enabled,
        attr1: args.draft.attr1.trim() || null,
        attr2: args.draft.attr2.trim() || null,
        attr3: args.draft.attr3.trim() || null,
        attr4: args.draft.attr4.trim() || null,
        attr5: args.draft.attr5.trim() || null,
        attr6: args.draft.attr6.trim() || null,
        attr7: args.draft.attr7.trim() || null,
      },
    });
    args.onSuccess();
  } catch (e) {
    args.onError(e);
  }
}

export function fireAndForget(p: Promise<unknown>) {
  p.catch(() => {
    // 사용자에게는 각 mutation onError에서 안내한다.
  });
}
