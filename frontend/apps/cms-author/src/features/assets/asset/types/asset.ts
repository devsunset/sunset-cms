/**
 * 자산(Assets) Author API와 주고받는 타입·Zod 스키마.
 * - 백엔드는 JSON camelCase로 응답한다(`AssetResponse` 등).
 * - 화면·훅·`services/assets.ts`에서 공통으로 import 한다.
 */
import { z } from 'zod';

/** 저장소 트리 한 노드: 그룹 + 업로드일(연·월·일)별 자산 개수 집계 */
export interface AssetFolderNodeResponse {
  groupCode: string;
  groupName: string;
  deptCode: string | null;
  year: string;
  month: string;
  day: string;
  count: number;
}

/** 목록/상세에 쓰이는 자산 한 건 (백엔드 AssetResponse, camelCase JSON) */
export interface AssetResponse {
  id: number;
  /** 저장소(테넌트/그룹) 코드 */
  groupCode: string;
  deptCode: string | null;
  /** 스토리지 오브젝트 키(다운로드·버전 등에서 사용) */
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
  /** EXIF 등 기술 메타데이터(JSON) */
  technicalMetadata: Record<string, unknown>;
  metadataUpdatedAt: string | null;
  creatorTool: string | null;
  /** 승인 워크플로 상태(문자열, 백엔드 도메인과 일치) */
  approvalStatus: string;
  /** 처리 파이프라인 상태 */
  processingState: string;
  lastModifiedBy: number | null;
  /** 업로드 폴더 경로 등 확장 필드(`ASSET_CUSTOM_METADATA_KEYS` 참고) */
  customMetadata: Record<string, unknown>;
  uploadedBy: number;
  /** 업로드 기준일(표시·필터에 사용, 형식은 API 계약 따름) */
  uploadedDate: string;
  deleted: boolean;
  /** 자산 분류 ID. null이면 미분류 */
  categoryId?: number | null;
  categoryName?: string | null;
  deletedAt: string | null;
  deletedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

/** 백엔드 `AssetService`와 동일한 `custom_metadata` 키 (폴더 경로·모바일 전용 원본) */
export const ASSET_CUSTOM_METADATA_KEYS = {
  uploadFolderPath: 'uploadFolderPath',
  mobileSourceKey: 'mobileSourceKey',
  mobileSourceOriginalName: 'mobileSourceOriginalName',
} as const;

/** 스토리지 업로드 완료 후 메타와 함께 등록할 때 본문 */
export interface AssetCreateRequest {
  fileKey: string;
  groupCode?: string | null;
  uploadedDate?: string | null; // YYYY-MM-DD
  originalName: string;
  title?: string | null;
  description?: string | null;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  altText: string;
  tags: string[];
  checksumSha256?: string | null;
  creatorTool?: string | null;
  technicalMetadata?: Record<string, unknown> | null;
  customMetadata?: Record<string, unknown> | null;
  /** `true`면 비동기로 동일 폴더에 `{basename}.webp` 파생 생성 */
  saveWebpDerivative?: boolean | null;
}

/** PATCH 본문(부분 수정) */
export interface AssetUpdateRequest {
  altText: string;
  title?: string | null;
  description?: string | null;
  tags?: string[] | null;
  checksumSha256?: string | null;
  technicalMetadata?: Record<string, unknown> | null;
  creatorTool?: string | null;
  approvalStatus?: string | null;
  processingState?: string | null;
  customMetadata?: Record<string, unknown> | null;
  /** 지정할 분류 ID. 생략하면 기존 분류 유지 */
  categoryId?: number | null;
  /** true면 분류 해제 */
  clearCategory?: boolean | null;
}

export const assetAltTextSchema = z
  .string()
  .trim()
  .min(1, 'alt_text는 필수입니다.')
  .max(500, 'alt_text는 500자 이내여야 합니다.');

export const assetTagsSchema = z
  .array(z.string().trim().min(1))
  .max(200, '태그는 너무 많습니다.');

export type AssetAltText = z.infer<typeof assetAltTextSchema>;
