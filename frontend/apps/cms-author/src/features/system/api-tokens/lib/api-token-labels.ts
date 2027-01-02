import type {
  ApiTokenRequestStatus,
  ApiTokenScope,
  ApiTokenStatus,
} from '@/features/system/api-tokens/types';

export function apiTokenScopeLabel(scope: ApiTokenScope): string {
  switch (scope) {
    case 'CONTENTS_READ':
      return '발행 콘텐츠 목록·단건 조회';
    case 'HEADLESS_READ':
      return '헤드리스 콘텐츠 JSON 조회';
  }
}

export const API_TOKEN_SCOPE_OPTIONS: readonly ApiTokenScope[] = [
  'CONTENTS_READ',
  'HEADLESS_READ',
];

export function apiTokenRequestStatusLabel(status: ApiTokenRequestStatus): string {
  switch (status) {
    case 'PENDING':
      return '심사 중';
    case 'APPROVED':
      return '승인·발급 완료';
    case 'REJECTED':
      return '반려';
  }
}

export function apiTokenStatusLabel(status: ApiTokenStatus): string {
  switch (status) {
    case 'ACTIVE':
      return '사용 중';
    case 'REVOKED':
      return '회수됨';
    case 'EXPIRED':
      return '만료됨';
  }
}

export function apiTokenStatusClass(status: ApiTokenStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-100 text-emerald-800';
    case 'REVOKED':
      return 'bg-red-100 text-red-800';
    case 'EXPIRED':
      return 'bg-amber-100 text-amber-800';
  }
}
