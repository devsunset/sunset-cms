import { describe, expect, it } from 'vitest';

import {
  actionTypeLabel,
  codeDescription,
  codeLabel,
  codeLabelIfKnown,
  hasCodeLabel,
} from './status-labels';

describe('codeLabel', () => {
  it('주요 상태 코드를 한국어로 바꾼다', () => {
    expect(codeLabel('GENERAL')).toBe('일반');
    expect(codeLabel('PUBLISHED')).toBe('발행');
    expect(codeLabel('ACTIVE')).toBe('활성');
    expect(codeLabel('COMPLETED')).toBe('완료');
    expect(codeLabel('ROLE_ADMIN')).toBe('관리자');
    expect(codeLabel('UPDATE')).toBe('수정');
    expect(codeLabel('CONTENT')).toBe('콘텐츠');
  });

  it('대소문자·공백을 정규화한다', () => {
    expect(codeLabel(' published ')).toBe('발행');
  });

  it('빈 값은 —, 모르는 코드는 영문 원문 대신 기타로 표시한다', () => {
    expect(codeLabel(null)).toBe('—');
    expect(codeLabel('')).toBe('—');
    expect(codeLabel('SOME_UNKNOWN_CODE')).toBe('기타');
  });
});

describe('codeLabelIfKnown', () => {
  it('알려진 코드만 바꾸고 한국어 표시값은 유지한다', () => {
    expect(codeLabelIfKnown('ROLE_EDITOR')).toBe('편집자');
    expect(codeLabelIfKnown('김편집')).toBe('김편집');
    expect(codeLabelIfKnown(null)).toBeNull();
    expect(hasCodeLabel('ACTIVE')).toBe(true);
    expect(hasCodeLabel('활성')).toBe(false);
  });
});

describe('actionTypeLabel', () => {
  it('코드와 컨트롤러 메서드 형태를 모두 라벨로 바꾼다', () => {
    expect(actionTypeLabel('UPDATE')).toBe('수정');
    expect(actionTypeLabel('AuthController#login')).toBe('로그인');
    expect(actionTypeLabel('ContentController#list')).toBe('목록 조회');
    expect(actionTypeLabel('UnknownController#frobnicate')).toBe('기타');
    expect(actionTypeLabel(null)).toBe('—');
  });
});

describe('codeDescription', () => {
  it('상태 코드의 뜻을 설명한다', () => {
    expect(codeDescription('DRAFT')).toContain('초안');
    expect(codeDescription('LOCKED')).toContain('잠긴');
    expect(codeDescription('PENDING')).toContain('기다리는');
  });

  it('설명이 없는 코드·빈 값은 undefined다', () => {
    expect(codeDescription('UPDATE')).toBeUndefined();
    expect(codeDescription('UNKNOWN_CODE')).toBeUndefined();
    expect(codeDescription(null)).toBeUndefined();
    expect(codeDescription('')).toBeUndefined();
  });
});
