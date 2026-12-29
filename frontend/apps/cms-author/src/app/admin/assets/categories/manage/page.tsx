import { AssetCategoriesPage } from '@/features/assets/categories/components/AssetCategoriesPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(ASSET_CATEGORY:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="ASSET_CATEGORY">
      <AssetCategoriesPage />
    </PermissionGate>
  );
}
