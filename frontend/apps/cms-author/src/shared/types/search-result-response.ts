export interface SearchResultResponse<T> {
  total: number;
  page: number;
  size: number;
  items: T[];
}
