/** 역할 매핑 텍스트(한 줄에 "그룹=역할")와 객체 사이 변환. 설정 화면 입력 형식이다. */
export function roleMappingToText(mapping: Readonly<Record<string, string>>): string {
  return Object.entries(mapping)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, role]) => `${group}=${role}`)
    .join('\n');
}

export type RoleMappingParseResult = Readonly<{
  mapping: Record<string, string>;
  error: string | null;
}>;

const KNOWN_ROLES = new Set(['SUPER_ADMIN', 'EDITOR', 'REVIEWER', 'AUTHOR', 'VIEWER']);

export function parseRoleMappingText(text: string): RoleMappingParseResult {
  const mapping: Record<string, string> = {};
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) {
      return { mapping, error: `역할 매핑 형식이 올바르지 않습니다: "${line}" (그룹=역할)` };
    }
    const group = line.slice(0, eq).trim();
    const role = line.slice(eq + 1).trim().toUpperCase();
    if (!KNOWN_ROLES.has(role)) {
      return {
        mapping,
        error: `역할 코드가 올바르지 않습니다: "${role}" (SUPER_ADMIN, EDITOR, REVIEWER, AUTHOR, VIEWER 중 하나)`,
      };
    }
    // eslint-disable-next-line security/detect-object-injection -- 검증된 그룹·역할만 넣는다.
    mapping[group] = role;
  }
  return { mapping, error: null };
}

export const ROLE_OPTIONS: readonly Readonly<{ value: string; label: string }>[] = [
  { value: 'SUPER_ADMIN', label: '최고 관리자 (SUPER_ADMIN)' },
  { value: 'EDITOR', label: '편집자 (EDITOR)' },
  { value: 'REVIEWER', label: '검토자 (REVIEWER)' },
  { value: 'AUTHOR', label: '작성자 (AUTHOR)' },
  { value: 'VIEWER', label: '열람자 (VIEWER)' },
];
