/**
 * 자산 Author API 클라이언트(브라우저 `fetch` 래퍼 `apiFetchJson`).
 *
 * - 베이스 URL은 Next가 `/api/admin/...`로 프록시하므로, 여기서는 **상대 경로**만 쓴다.
 * - 목록/필터 쿼리 파라미터 이름은 **백엔드 Query DTO와 동일**해야 한다(오타 시 조용히 무시될 수 있음).
 * - React Query 훅(`hooks/*`)의 `queryKey` 문자열과 엔드포인트 의미를 맞춰 두었으니, API 변경 시 훅·이 파일을 함께 본다.
 */
import type {
  AssetCreateRequest,
  AssetFolderNodeResponse,
  AssetResponse,
  AssetUpdateRequest,
} from '@/features/assets/asset/types/asset';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';

export * from '@/features/assets/asset/services/assets-workflow';

/** 접근 가능한 저장소 그룹 한 건(cms_common_code, category=GROUP 기준 표시명). */
export type AssetAccessibleGroupItem = Readonly<{
  code: string;
  name: string;
}>;

/** 로그인 사용자가 접근 가능한 저장소 그룹 코드 목록 + 전체 조회 권한 + 표시명 */
export type AssetAccessibleGroups = Readonly<{
  codes: string[];
  viewAllAllowed: boolean;
  /** 자산 0건 그룹도 포함. 목록 비어 있으면 빈 배열. */
  groups: readonly AssetAccessibleGroupItem[];
}>;

/** `GET /api/admin/assets/accessible-groups` — 저장소 셀렉터·RBAC 범위에 사용 */
export async function getAccessibleAssetGroups(): Promise<AssetAccessibleGroups> {
  const res = await apiFetchJson<AssetAccessibleGroups>('/api/admin/assets/accessible-groups', {
    credentials: 'same-origin',
  });
  const d = res.data;
  if (!d || !Array.isArray(d.codes)) {
    return { codes: [], viewAllAllowed: false, groups: [] };
  }
  const rawGroups = d.groups;
  const groups: AssetAccessibleGroupItem[] = Array.isArray(rawGroups)
    ? rawGroups
        .filter(
          (g): g is { code: string; name: string } =>
            g != null && typeof g.code === 'string' && typeof g.name === 'string',
        )
        .map((g) => ({ code: g.code, name: g.name }))
    : [];
  return { codes: d.codes, viewAllAllowed: Boolean(d.viewAllAllowed), groups };
}

/**
 * `GET /api/admin/assets/folders` — 왼쪽 저장소 트리(그룹·연·월·일·건수) 데이터.
 * @param groupCode 특정 그룹만 볼 때(선택). 생략 시 서버가 허용하는 범위 전체.
 */
export async function getAssetFolders(groupCode?: string): Promise<AssetFolderNodeResponse[]> {
  const params = new URLSearchParams();
  if (groupCode != null && groupCode.trim().length > 0) params.set('groupCode', groupCode.trim());
  const qs = params.toString();
  const url = qs ? `/api/admin/assets/folders?${qs}` : '/api/admin/assets/folders';

  const res = await apiFetchJson<AssetFolderNodeResponse[]>(url, { credentials: 'same-origin' });
  return res.data ?? [];
}

type AssetFacetFilterRequest = Readonly<{
  groupCode?: string;
  deptCode?: string;
  year?: string;
  month?: string;
  day?: string;
  q?: string;
  mimeType?: string;
  fileType?: 'IMAGES' | 'VIDEOS' | 'DOCUMENTS' | 'OTHER';
  approvalStatus?: 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'NO_STATUS';
  uploadedBy?: number;
  uploadedDateFrom?: string;
  uploadedDateTo?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
  modifiedAtFrom?: string;
  modifiedAtTo?: string;
  categoryId?: number;
}>;

type AssetListRequest = AssetFacetFilterRequest &
  Readonly<{
    page: number;
    size: number;
    sortBy?: 'UPLOADED_DATE' | 'CREATED_AT' | 'MODIFIED_AT' | 'NAME' | 'FILE_SIZE';
    sortDir?: 'ASC' | 'DESC';
  }>;

function appendAssetFilterSearchParams(sp: URLSearchParams, params: AssetFacetFilterRequest): void {
  const pairs: ReadonlyArray<readonly [string, string | number | undefined]> = [
    ['groupCode', params.groupCode],
    ['deptCode', params.deptCode],
    ['year', params.year],
    ['month', params.month],
    ['day', params.day],
    ['q', params.q],
    ['mimeType', params.mimeType],
    ['fileType', params.fileType],
    ['approvalStatus', params.approvalStatus],
    ['uploadedBy', params.uploadedBy],
    ['uploadedDateFrom', params.uploadedDateFrom],
    ['uploadedDateTo', params.uploadedDateTo],
    ['createdAtFrom', params.createdAtFrom],
    ['createdAtTo', params.createdAtTo],
    ['modifiedAtFrom', params.modifiedAtFrom],
    ['modifiedAtTo', params.modifiedAtTo],
    ['categoryId', params.categoryId],
  ];
  for (const [key, value] of pairs) {
    if (value != null && `${value}`.length > 0) {
      sp.set(key, String(value));
    }
  }
}

/**
 * `GET /api/admin/assets` — 자산 목록(페이지네이션). 쿼리스트링은 `params`와 1:1 대응.
 * 날짜 `*To`는 화면에서 inclusive로 쓰이고, 서버가 end-exclusive로 변환할 수 있다.
 */
export async function getAssetsList(params: AssetListRequest): Promise<SearchResultResponse<AssetResponse>> {
  const sp = new URLSearchParams();
  sp.set('page', String(params.page));
  sp.set('size', String(params.size));
  appendAssetFilterSearchParams(sp, params);
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortDir) sp.set('sortDir', params.sortDir);

  const url = `/api/admin/assets?${sp.toString()}`;
  const res = await apiFetchJson<SearchResultResponse<AssetResponse>>(url, { credentials: 'same-origin' });
  if (!res.data) {
    throw new Error('자산 목록 조회에 실패했습니다.');
  }
  return res.data;
}

/** `GET /api/admin/assets/:id` — 상세 패널·메타 수정 시 */
export async function getAssetById(id: number): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}`, {
    credentials: 'same-origin',
  });
  if (!res.data) {
    throw new Error('자산을 불러오지 못했습니다.');
  }
  return res.data;
}

/** `POST /api/admin/assets/:id/resize` — 비율 유지 리사이즈 파생 저장(ASSET_EDIT UPDATE) */
export async function resizeAssetDerivative(
  id: number,
  body: Readonly<{ targetWidthPx: number; outputFormat: 'original' | 'webp' }>,
): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}/resize`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.data) {
    throw new Error('리사이즈 파생 저장에 실패했습니다.');
  }
  return res.data;
}

/** `POST /api/admin/assets/:id/renditions/reprocess` — 렌디션 재생성 요청(ASSET_VERSION UPDATE) */
export async function requestRenditionReprocess(id: number): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}/renditions/reprocess`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.data) {
    throw new Error('렌디션 재처리 응답이 비어 있습니다.');
  }
  return res.data;
}

export type AssetFacetItem = Readonly<{
  value: string;
  label: string;
  count: number;
}>;

export type AssetUploadedDateRangeBucket = Readonly<{
  value: string;
  label: string;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD (서버에서 end-exclusive로 사용)
  count: number;
}>;

export type AssetFacets = Readonly<{
  approvalStatus: AssetFacetItem[];
  fileType: AssetFacetItem[];
  mimeTypeTopN: AssetFacetItem[];
  uploadedDateRangeBuckets: AssetUploadedDateRangeBucket[];
}>;

/**
 * `GET /api/admin/assets/facets` — Facet(속성별 집계: 승인·유형·MIME·업로드 기간 버킷 등).
 * 목록과 **동일한 필터 스코프**를 넘겨야 필터 옵션과 목록이 일치한다.
 */
export async function getAssetFacets(params: AssetFacetFilterRequest): Promise<AssetFacets> {
  const sp = new URLSearchParams();
  appendAssetFilterSearchParams(sp, params);

  const qs = sp.toString();
  const url = qs ? `/api/admin/assets/facets?${qs}` : '/api/admin/assets/facets';

  const res = await apiFetchJson<AssetFacets>(url, { credentials: 'same-origin' });
  if (!res.data) {
    throw new Error('자산 facet 조회에 실패했습니다.');
  }
  return {
    approvalStatus: res.data.approvalStatus ?? [],
    fileType: res.data.fileType ?? [],
    mimeTypeTopN: res.data.mimeTypeTopN ?? [],
    uploadedDateRangeBuckets: res.data.uploadedDateRangeBuckets ?? [],
  };
}

export type AssetMetadataField = Readonly<{
  tabKey: string;
  fieldKey: string;
  label: string;
  fieldType: string;
  required: boolean;
  readOnly: boolean;
  enumValues: string[];
  placeholder?: string | null;
  helpText?: string | null;
  sortOrder: number;
}>;

export type AssetMetadataSchemaResolve = Readonly<{
  schemaKey: string;
  title: string;
  description?: string | null;
  mimeExact?: string | null;
  mimePrefix?: string | null;
  version: number;
  fields: AssetMetadataField[];
}>;

/** `GET .../metadata-schemas/resolve` — MIME별 동적 메타데이터 폼 필드 */
export async function resolveAssetMetadataSchema(params: {
  mimeType?: string;
}): Promise<AssetMetadataSchemaResolve> {
  const sp = new URLSearchParams();
  if (params.mimeType != null && params.mimeType.trim().length > 0) {
    sp.set('mimeType', params.mimeType.trim());
  }
  const qs = sp.toString();
  const url = qs
    ? `/api/admin/assets/metadata-schemas/resolve?${qs}`
    : '/api/admin/assets/metadata-schemas/resolve';
  const res = await apiFetchJson<AssetMetadataSchemaResolve>(url, { credentials: 'same-origin' });
  if (!res.data) throw new Error('메타데이터 스키마 조회에 실패했습니다.');
  return {
    ...res.data,
    fields: res.data.fields ?? [],
  };
}

/** `POST /api/admin/assets` — 업로드 완료 후 메타 등록 */
export async function createAsset(body: AssetCreateRequest): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>('/api/admin/assets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  if (!res.data) throw new Error('자산 등록에 실패했습니다.');
  return res.data;
}

/** `PATCH /api/admin/assets/:id` */
export async function updateAsset(id: number, body: AssetUpdateRequest): Promise<AssetResponse> {
  const res = await apiFetchJson<AssetResponse>(`/api/admin/assets/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  if (!res.data) throw new Error('자산 수정에 실패했습니다.');
  return res.data;
}

/** `DELETE /api/admin/assets/:id` — 소프트 삭제(휴지통으로 이동) */
export async function deleteAsset(id: number): Promise<void> {
  const res = await apiFetchJson<unknown>(`/api/admin/assets/${id}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  if (!res.success) throw new Error(res.message ?? '삭제에 실패했습니다.');
}

/** `GET /api/admin/assets/trash` — 휴지통 목록 */
export async function getTrashAssetsList(params: {
  page: number;
  size: number;
  groupCode?: string;
  deptCode?: string;
  year?: string;
  month?: string;
  day?: string;
  q?: string;
  mimeType?: string;
  uploadedBy?: number;
  sortBy?: 'UPLOADED_DATE' | 'CREATED_AT' | 'MODIFIED_AT' | 'NAME' | 'FILE_SIZE';
  sortDir?: 'ASC' | 'DESC';
}): Promise<SearchResultResponse<AssetResponse>> {
  const sp = new URLSearchParams();
  sp.set('page', String(params.page));
  sp.set('size', String(params.size));

  if (params.groupCode) sp.set('groupCode', params.groupCode);
  if (params.deptCode) sp.set('deptCode', params.deptCode);
  if (params.year) sp.set('year', params.year);
  if (params.month) sp.set('month', params.month);
  if (params.day) sp.set('day', params.day);
  if (params.q) sp.set('q', params.q);
  if (params.mimeType) sp.set('mimeType', params.mimeType);
  if (params.uploadedBy != null) sp.set('uploadedBy', String(params.uploadedBy));
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortDir) sp.set('sortDir', params.sortDir);

  const url = `/api/admin/assets/trash?${sp.toString()}`;
  const res = await apiFetchJson<SearchResultResponse<AssetResponse>>(url, { credentials: 'same-origin' });
  if (!res.data) {
    throw new Error('휴지통 목록 조회에 실패했습니다.');
  }
  return res.data;
}

/** `POST .../restore` — 휴지통에서 복구 */
export async function restoreAsset(id: number): Promise<void> {
  const res = await apiFetchJson<unknown>(`/api/admin/assets/${id}/restore`, {
    method: 'POST',
    credentials: 'same-origin',
  });
  if (!res.success) throw new Error(res.message ?? '복구에 실패했습니다.');
}

/** `DELETE .../purge` — 영구 삭제 */
export async function purgeAsset(id: number): Promise<void> {
  const res = await apiFetchJson<unknown>(`/api/admin/assets/${id}/purge`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  if (!res.success) throw new Error(res.message ?? '영구 삭제에 실패했습니다.');
}

export type AssetBulkFailure = Readonly<{
  id: number;
  code: string;
  message: string;
}>;

export type AssetBulkResult = Readonly<{
  succeededIds: number[];
  failed: AssetBulkFailure[];
}>;

/** ids 배열을 JSON으로 POST하는 bulk 패턴(복구·영구 삭제·소프트 삭제 공통). */
async function postBulkIds(url: string, ids: number[]): Promise<AssetBulkResult> {
  const res = await apiFetchJson<AssetBulkResult>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ ids }),
  });
  if (!res.data) throw new Error(res.message ?? '요청에 실패했습니다.');
  return {
    succeededIds: res.data.succeededIds ?? [],
    failed: res.data.failed ?? [],
  };
}

export async function bulkRestoreAssets(ids: number[]): Promise<AssetBulkResult> {
  return postBulkIds('/api/admin/assets/bulk/restore', ids);
}

export async function bulkPurgeAssets(ids: number[]): Promise<AssetBulkResult> {
  return postBulkIds('/api/admin/assets/bulk/purge', ids);
}

export async function bulkDeleteAssets(ids: number[]): Promise<AssetBulkResult> {
  return postBulkIds('/api/admin/assets/bulk/delete', ids);
}

/** 태그 add/remove용 bulk(본문에 ids+tags). */
async function postBulkTags(url: string, payload: { ids: number[]; tags: string[] }): Promise<AssetBulkResult> {
  const res = await apiFetchJson<AssetBulkResult>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  if (!res.data) throw new Error(res.message ?? '요청에 실패했습니다.');
  return {
    succeededIds: res.data.succeededIds ?? [],
    failed: res.data.failed ?? [],
  };
}

export async function bulkAddAssetTags(ids: number[], tags: string[]): Promise<AssetBulkResult> {
  return postBulkTags('/api/admin/assets/bulk/tags/add', { ids, tags });
}

export async function bulkRemoveAssetTags(ids: number[], tags: string[]): Promise<AssetBulkResult> {
  return postBulkTags('/api/admin/assets/bulk/tags/remove', { ids, tags });
}

/**
 * `POST .../upload-url` — 스토리지에 PUT할 presigned URL과 `fileKey` 발급(업로드 위저드).
 */
export async function requestUploadUrl(params: {
  filename: string;
  contentType: string;
  fileSize?: number;
  groupCode?: string;
}): Promise<{
  uploadUrl: string;
  fileKey: string;
  groupCode: string;
  deptCode: string | null;
  uploadedDate: string;
}> {
  const sp = new URLSearchParams();
  sp.set('filename', params.filename);
  sp.set('contentType', params.contentType);
  if (params.fileSize) sp.set('fileSize', String(params.fileSize));
  if (params.groupCode) sp.set('groupCode', params.groupCode);

  const url = `/api/admin/assets/upload-url?${sp.toString()}`;
  const res = await apiFetchJson<{
    uploadUrl: string;
    fileKey: string;
    groupCode: string;
    deptCode: string | null;
    uploadedDate: string;
  }>(url, { method: 'POST', credentials: 'same-origin' });
  if (!res.data) throw new Error('업로드 URL 발급에 실패했습니다.');
  return res.data;
}

/** `GET .../download-url` — 다운로드용 임시 URL */
export async function getDownloadUrl(fileKey: string): Promise<string> {
  const sp = new URLSearchParams();
  sp.set('fileKey', fileKey);
  const url = `/api/admin/assets/download-url?${sp.toString()}`;
  const res = await apiFetchJson<{ downloadUrl: string }>(url, { credentials: 'same-origin' });
  return res.data?.downloadUrl ?? '';
}

export type AssetVersionItem = Readonly<{
  versionNo: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  checksumSha256: string | null;
  comment: string | null;
  createdAt: string | null;
  createdBy: number | null;
}>;

export type AssetVersionDetail = Readonly<{
  versionNo: number;
  fileKey: string;
  originalName: string;
  title: string;
  description: string | null;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  tags: string[];
  altText: string;
  checksumSha256: string | null;
  technicalMetadata: Record<string, unknown>;
  metadataUpdatedAt: string | null;
  creatorTool: string | null;
  approvalStatus: string | null;
  processingState: string | null;
  customMetadata: Record<string, unknown>;
  comment: string | null;
  createdAt: string | null;
  createdBy: number | null;
}>;

/** `GET .../versions` — 버전 이력 목록 */
export async function getAssetVersions(assetId: number): Promise<AssetVersionItem[]> {
  const res = await apiFetchJson<AssetVersionItem[]>(`/api/admin/assets/${assetId}/versions`, {
    credentials: 'same-origin',
  });
  return res.data ?? [];
}

/** `GET .../versions/:versionNo` — 특정 버전 스냅샷 */
export async function getAssetVersionDetail(assetId: number, versionNo: number): Promise<AssetVersionDetail> {
  const res = await apiFetchJson<AssetVersionDetail>(`/api/admin/assets/${assetId}/versions/${versionNo}`, {
    credentials: 'same-origin',
  });
  if (!res.data) throw new Error('버전 상세 조회에 실패했습니다.');
  return res.data;
}

/** 새 버전 파일 업로드용 presigned URL */
export async function createAssetVersionUploadUrl(args: {
  assetId: number;
  filename: string;
  contentType: string;
  fileSize?: number;
  comment?: string;
}): Promise<{ uploadUrl: string; fileKey: string; versionNo: number }> {
  const sp = new URLSearchParams();
  sp.set('filename', args.filename);
  sp.set('contentType', args.contentType);
  if (args.fileSize) sp.set('fileSize', String(args.fileSize));
  if (args.comment) sp.set('comment', args.comment);
  const url = `/api/admin/assets/${args.assetId}/versions/upload-url?${sp.toString()}`;
  const res = await apiFetchJson<{ uploadUrl: string; fileKey: string; versionNo: number }>(url, {
    method: 'POST',
    credentials: 'same-origin',
  });
  if (!res.data) throw new Error('버전 업로드 URL 발급에 실패했습니다.');
  return res.data;
}

/** 스토리지 업로드 완료 후 버전 레코드 반영 */
export async function completeAssetVersionUpload(args: {
  assetId: number;
  versionNo: number;
  fileKey: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  comment?: string;
  saveWebpDerivative?: boolean;
}): Promise<void> {
  const res = await apiFetchJson<unknown>(
    `/api/admin/assets/${args.assetId}/versions/complete`,
    {
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify({
        versionNo: args.versionNo,
        fileKey: args.fileKey,
        originalName: args.originalName,
        mimeType: args.mimeType,
        fileSize: args.fileSize,
        width: args.width ?? null,
        height: args.height ?? null,
        comment: args.comment,
        makeCurrent: true,
        saveWebpDerivative: args.saveWebpDerivative ?? false,
      }),
      headers: { 'content-type': 'application/json' },
    },
  );
  if (!res.success) {
    const msg = res.message?.trim();
    throw new Error(msg && msg.length > 0 ? msg : '버전 업로드 완료 처리에 실패했습니다.');
  }
}

/** 과거 버전을 현재 버전으로 전환 */
export async function makeAssetVersionCurrent(args: { assetId: number; versionNo: number; comment?: string }): Promise<void> {
  const res = await apiFetchJson<unknown>(
    `/api/admin/assets/${args.assetId}/versions/${args.versionNo}/make-current`,
    {
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify({ comment: args.comment ?? '' }),
      headers: { 'content-type': 'application/json' },
    },
  );
  if (!res.success) {
    const msg = res.message?.trim();
    throw new Error(msg && msg.length > 0 ? msg : '버전 전환에 실패했습니다.');
  }
}

