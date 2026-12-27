export interface SearchResult<T> {
  total: number;
  page: number;
  size: number;
  items: T[];
}
