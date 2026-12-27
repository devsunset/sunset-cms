export type TagItem = Readonly<{
  id: number;
  keyword: string;
  displayLabel: string;
  normalizedKeyword: string;
  active: boolean;
  excluded: boolean;
}>;

export type TagWriteRequest = Readonly<{
  keyword: string;
  displayLabel: string;
  active: boolean;
  excluded: boolean;
}>;

export type TagMergeRequest = Readonly<{
  sourceTagId: number;
  targetTagId: number;
}>;
