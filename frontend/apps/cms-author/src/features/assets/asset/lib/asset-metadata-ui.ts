'use client';

export function parseTagsInput(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function usageRightsLabel(value: string): string {
  const v = value.trim().toUpperCase();
  switch (v) {
    case 'INTERNAL':
      return '내부';
    case 'PUBLIC':
      return '공개';
    case 'RESTRICTED':
      return '제한';
    default:
      return value;
  }
}

export function schemaEnumOptionLabel(fieldKey: string, rawValue: string): string {
  if (fieldKey === 'usageRights') {
    return `${usageRightsLabel(rawValue)} (${rawValue})`;
  }
  return rawValue;
}

