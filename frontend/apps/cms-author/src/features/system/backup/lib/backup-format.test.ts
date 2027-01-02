import { describe, expect, it } from 'vitest';

import { formatBytes, planRows, validateBackupFile } from './backup-format';

describe('backup-format', () => {
  it('파일 크기를 사람이 읽는 단위로 바꾼다', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(-1)).toBe('-');
  });

  it('계획 건수를 표 행으로 바꾼다', () => {
    const rows = planRows({
      contentCreate: 1,
      contentUpdate: 2,
      contentSkip: 3,
      contentConflict: 4,
      revisionUpsert: 5,
      assetCreate: 6,
      assetUpdate: 7,
      assetSkip: 8,
      assetConflict: 9,
    });
    expect(rows).toEqual([
      { label: '새로 생성', content: 1, asset: 6 },
      { label: '기존 갱신', content: 2, asset: 7 },
      { label: '건너뜀', content: 3, asset: 8 },
      { label: '충돌로 제외', content: 4, asset: 9 },
    ]);
  });

  it('복원 파일 선택을 검증한다', () => {
    expect(validateBackupFile({ name: 'backup.json.gz', size: 1024 })).toBeNull();
    expect(validateBackupFile({ name: 'backup.json', size: 1024 })).toBeNull();
    expect(validateBackupFile({ name: 'backup.zip', size: 1024 })).toContain('.json.gz');
    expect(validateBackupFile({ name: 'backup.json.gz', size: 0 })).toContain('빈 파일');
    expect(
      validateBackupFile({ name: 'backup.json.gz', size: 11 * 1024 * 1024 }),
    ).toContain('10MB');
  });
});
