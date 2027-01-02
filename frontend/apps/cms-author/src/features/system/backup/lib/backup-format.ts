/** 백업·복원 화면 표시용 순수 헬퍼. */

export type BackupRestoreMode = 'OVERWRITE' | 'SKIP_EXISTING';

export type BackupPlan = Readonly<{
  contentCreate: number;
  contentUpdate: number;
  contentSkip: number;
  contentConflict: number;
  revisionUpsert: number;
  assetCreate: number;
  assetUpdate: number;
  assetSkip: number;
  assetConflict: number;
}>;

export const RESTORE_MODE_OPTIONS: ReadonlyArray<
  Readonly<{ value: BackupRestoreMode; label: string; hint: string }>
> = [
  {
    value: 'OVERWRITE',
    label: '덮어쓰기',
    hint: '같은 콘텐츠·자산은 파일 내용으로 갱신하고, 없는 항목은 새로 만듭니다.',
  },
  {
    value: 'SKIP_EXISTING',
    label: '기존 항목 건너뛰기',
    hint: '이미 있는 콘텐츠·자산은 그대로 두고, 없는 항목만 새로 만듭니다.',
  },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'] as const;
  let value = bytes / 1024;
  let unit: string = units[0];
  for (const next of units) {
    unit = next;
    if (value < 1024) break;
    value /= 1024;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${unit}`;
}

/** 계획 건수를 화면 표 행으로 바꾼다. */
export function planRows(
  plan: BackupPlan,
): ReadonlyArray<Readonly<{ label: string; content: number; asset: number }>> {
  return [
    { label: '새로 생성', content: plan.contentCreate, asset: plan.assetCreate },
    { label: '기존 갱신', content: plan.contentUpdate, asset: plan.assetUpdate },
    { label: '건너뜀', content: plan.contentSkip, asset: plan.assetSkip },
    { label: '충돌로 제외', content: plan.contentConflict, asset: plan.assetConflict },
  ];
}

/** 복원 파일 선택 검증. 문제가 있으면 사유, 없으면 null. */
export function validateBackupFile(file: Readonly<{ name: string; size: number }>): string | null {
  if (file.size === 0) {
    return '빈 파일입니다. 백업 파일을 다시 선택하세요.';
  }
  if (file.size > 10 * 1024 * 1024) {
    return '파일이 너무 큽니다. 10MB 이하 백업 파일만 복원할 수 있습니다.';
  }
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.json.gz') && !lower.endsWith('.json') && !lower.endsWith('.gz')) {
    return 'SUNSET CMS 백업 파일(.json.gz)을 선택하세요.';
  }
  return null;
}
