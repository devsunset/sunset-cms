/**
 * 자산 feature 타입 재export. 구현은 `./Asset` 한 곳을 본다.
 */
export type {
  AssetAltText,
  AssetCreateRequest,
  AssetFolderNodeResponse,
  AssetResponse,
  AssetUpdateRequest,
} from './Asset';
export { ASSET_CUSTOM_METADATA_KEYS, assetAltTextSchema, assetTagsSchema } from './Asset';

