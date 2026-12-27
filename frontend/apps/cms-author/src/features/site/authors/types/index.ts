export type AuthorItem = Readonly<{
  id: number;
  displayName: string;
  organization?: string | null;
  positionName?: string | null;
  bio?: string | null;
  profileImageUrl?: string | null;
  active: boolean;
  mappedPostCount?: number | null;
}>;

export type AuthorWriteRequest = Readonly<{
  displayName: string;
  organization?: string | null;
  positionName?: string | null;
  bio?: string | null;
  profileImageUrl?: string | null;
  active: boolean;
}>;

export type AuthorMappedPost = Readonly<{
  postId: number;
  postTitle: string;
  postStatus: string;
}>;
