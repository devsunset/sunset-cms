import { AuditLogsPage } from '@/features/logs/audit/components/AuditLogsPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(AUDIT_LOG:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function AccessLogsPage() {
  return (
    <PermissionGate resource="AUDIT_LOG">
      <AuditLogsPage variant="access" />
    </PermissionGate>
  );
}
