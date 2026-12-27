export type DefaultContentItem = Readonly<{
  id: number;
  title: string;
  slug?: string | null;
  createdAt: string;
}>;

export type DefaultNodeContentsProps = Readonly<{
  path: string;
  nodeName?: string | null;
  total: number;
  listError?: string;
  contents: DefaultContentItem[];
}>;
