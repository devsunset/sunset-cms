export type PostGroupItem = Readonly<{
  id: number;
  groupCode: string;
  groupName: string;
  description?: string | null;
  active: boolean;
}>;

export type PostItem = Readonly<{
  id: number;
  groupId: number;
  groupName: string;
  title: string;
  bodyHtml: string;
  status: string;
  viewCount: number;
  active: boolean;
}>;

export type PostGroupWriteRequest = Readonly<{
  groupCode: string;
  groupName: string;
  description?: string | null;
  active: boolean;
}>;

export type PostWriteRequest = Readonly<{
  groupId: number;
  title: string;
  bodyHtml: string;
  status: string;
  active: boolean;
}>;
