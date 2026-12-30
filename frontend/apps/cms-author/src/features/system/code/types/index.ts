export type CommonCodeGroupResponse = Readonly<{
  id: number;
  groupKey: string;
  groupName: string;
  description: string | null;
  codeDivision: 'GENERAL' | 'CONTENT_TYPE' | 'SYSTEM';
  systemOnly: boolean;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}>;

export type CommonCodeItemResponse = Readonly<{
  id: number;
  groupId: number;
  parentId: number | null;
  code: string;
  name: string;
  description: string | null;
  attr1: string | null;
  attr2: string | null;
  attr3: string | null;
  attr4: string | null;
  attr5: string | null;
  attr6: string | null;
  attr7: string | null;
  codeDivision: 'GENERAL' | 'CONTENT_TYPE' | 'SYSTEM';
  systemOnly: boolean;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  /** 직접 자식 코드 개수 (0이면 하위 없음) */
  childCount: number;
}>;

/** 코드 패널 breadcrumb(하위 탐색 시 스택) */
export type CommonCodeItemPathSegment = Readonly<{
  id: number;
  code: string;
  name: string;
}>;

export type CommonCodeTreeResponse = Readonly<{
  id: number;
  groupId: number;
  parentId: number | null;
  code: string;
  name: string;
  enabled: boolean;
  sortOrder: number;
  depth: number;
}>;

/** 그룹 등록·수정 폼 초안 */
export type CommonCodeGroupDraft = {
  groupKey: string;
  groupName: string;
  description: string;
  enabled: boolean;
  codeDivision: 'GENERAL' | 'CONTENT_TYPE' | 'SYSTEM';
};

/** 코드 등록·수정 폼 초안 */
export type CommonCodeItemDraft = {
  code: string;
  name: string;
  description: string;
  enabled: boolean;
  attr1: string;
  attr2: string;
  attr3: string;
  attr4: string;
  attr5: string;
  attr6: string;
  attr7: string;
};

export function emptyCommonCodeGroupDraft(): CommonCodeGroupDraft {
  return {
    groupKey: '',
    groupName: '',
    description: '',
    enabled: true,
    codeDivision: 'GENERAL',
  };
}

export function emptyCommonCodeItemDraft(): CommonCodeItemDraft {
  return {
    code: '',
    name: '',
    description: '',
    enabled: true,
    attr1: '',
    attr2: '',
    attr3: '',
    attr4: '',
    attr5: '',
    attr6: '',
    attr7: '',
  };
}

