import { CommonCodePage } from '@/features/system/code/components/CommonCodePage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(COMMON_CODE:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function CommonCodesPage() {
  return (
    <PermissionGate resource="COMMON_CODE">
      <CommonCodePage />
    </PermissionGate>
  );
}
