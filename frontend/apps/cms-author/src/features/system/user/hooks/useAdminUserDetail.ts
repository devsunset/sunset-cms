'use client';

import type {
  AdminDepartmentOption,
  AdminGroupOption,
  AdminUserDetail,
  AdminUserRoleOption,
} from '@/features/system/user/types';

import { apiFetchJson } from '@sunset/api-common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

function userApiSeg(loginId: string): string {
  return encodeURIComponent(loginId.trim());
}

export function useAdminUserDetail(userId: string, queryEnabled: boolean) {
  const key = userId.trim();
  return useQuery({
    queryKey: ['author-user-detail', key],
    queryFn: async () => {
      const r = await apiFetchJson<AdminUserDetail>(
        `/api/admin/system/users/${userApiSeg(key)}`,
      );
      if (!r.success || r.data == null) {
        throw new Error(r.message ?? '사용자 정보를 불러오지 못했습니다.');
      }
      return r.data;
    },
    enabled: key.length > 0 && queryEnabled,
  });
}

export function useAdminRoleOptions(enabled: boolean) {
  return useQuery({
    queryKey: ['author-user-role-options'],
    queryFn: async () => {
      const r = await apiFetchJson<AdminUserRoleOption[]>(
        `/api/admin/system/users/meta/roles`,
      );
      if (!r.success || r.data == null) {
        throw new Error(r.message ?? '역할 목록을 불러오지 못했습니다.');
      }
      return r.data;
    },
    enabled,
  });
}

export function useAdminDepartmentOptions(enabled: boolean) {
  return useQuery({
    queryKey: ['author-user-department-options'],
    queryFn: async () => {
      const r = await apiFetchJson<AdminDepartmentOption[]>(
        `/api/admin/system/users/meta/departments`,
      );
      if (!r.success || r.data == null) {
        throw new Error(r.message ?? '부서 목록을 불러오지 못했습니다.');
      }
      return r.data;
    },
    enabled,
  });
}

export function useEnabledGroups(enabled: boolean) {
  return useQuery({
    queryKey: ['author-user-enabled-groups'],
    queryFn: async () => {
      const g = await apiFetchJson<{ id: number }>(
        `/api/admin/system/code/groups/by-key/TENANT_GROUP`,
      );
      if (!g.success || g.data == null)
        throw new Error(
          g.message ?? '그룹(테넌트) 정보를 불러오지 못했습니다.',
        );

      const items = await apiFetchJson<AdminGroupOption[]>(
        `/api/admin/system/code/groups/${g.data.id}/items?enabled=true`,
      );
      if (!items.success || items.data == null) {
        throw new Error(items.message ?? '그룹 목록을 불러오지 못했습니다.');
      }
      return items.data;
    },
    enabled,
  });
}

/** USER_ADMIN:UPDATE 보유자: 임시 비밀번호 재발급·메일(또는 로그 스텁) */
export function useAdminUserPasswordReset(userId: string) {
  const qc = useQueryClient();
  const key = userId.trim();
  return useMutation({
    mutationFn: async () => {
      const json = await apiFetchJson<null>(
        `/api/admin/system/users/${userApiSeg(key)}/password-reset`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        },
      );
      if (!json.success) {
        throw new Error(json.message ?? '요청에 실패했습니다.');
      }
      return json.message ?? '임시 비밀번호가 발급되었습니다.';
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['author-user-detail', key] });
      void qc.invalidateQueries({ queryKey: ['author-users'] });
    },
  });
}

export function usePatchAdminUser(userId: string) {
  const qc = useQueryClient();
  const key = userId.trim();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const json = await apiFetchJson<AdminUserDetail>(
        `/api/admin/system/users/${userApiSeg(key)}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null) {
        throw new Error(json.message ?? '저장 응답이 없습니다.');
      }
      return json.data;
    },
    onSuccess: (data) => {
      const nextKey = (data.userId ?? key).trim();
      void qc.invalidateQueries({ queryKey: ['author-user-detail', nextKey] });
      void qc.invalidateQueries({ queryKey: ['author-user-detail', key] });
      void qc.invalidateQueries({ queryKey: ['author-users'] });
    },
  });
}

export function useCreateAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const json = await apiFetchJson<AdminUserDetail>(
        '/api/admin/system/users',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null) {
        throw new Error(json.message ?? '등록 응답이 없습니다.');
      }
      return json.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['author-users'] });
    },
  });
}

/** USER_ADMIN:DELETE 보유자: 사용자 삭제(탈퇴 처리) */
export function useDeleteAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const json = await apiFetchJson<null>(
        `/api/admin/system/users/${userApiSeg(userId)}`,
        { method: 'DELETE', credentials: 'same-origin' },
      );
      if (!json.success) {
        throw new Error(json.message ?? '삭제에 실패했습니다.');
      }
    },
    onSuccess: (_data, userId) => {
      void qc.invalidateQueries({
        queryKey: ['author-user-detail', userId.trim()],
      });
      void qc.invalidateQueries({ queryKey: ['author-users'] });
    },
  });
}
