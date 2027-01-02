import type { SiteHealthStatus } from '@/features/system/health/types';

export function healthStatusLabel(status: SiteHealthStatus): string {
  switch (status) {
    case 'UP':
      return '정상';
    case 'DEGRADED':
      return '일부 이상';
    case 'DOWN':
      return '장애';
    case 'DISABLED':
      return '꺼짐(선택 구성)';
  }
}

export function healthStatusClass(status: SiteHealthStatus): string {
  switch (status) {
    case 'UP':
      return 'bg-emerald-100 text-emerald-800';
    case 'DEGRADED':
      return 'bg-amber-100 text-amber-800';
    case 'DOWN':
      return 'bg-red-100 text-red-800';
    case 'DISABLED':
      return 'bg-muted text-muted-foreground';
  }
}
