import { describe, expect, it, vi } from 'vitest';

import {
  clampPreviewWidth,
  PREVIEW_DEVICE_PRESETS,
  previewBreakpointLabel,
  PreviewViewportShell,
} from './PreviewViewportShell';

import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/content/contents/preview/editor',
  useSearchParams: () => new URLSearchParams('draftKey=draft-1'),
}));

vi.mock('@/features/site/css-themes/components/CssThemePreviewScope', () => ({
  CssThemePreviewScope: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

describe('PreviewViewportShell', () => {
  it('기기 프리셋과 너비 눈금자를 보여준다', () => {
    render(
      <PreviewViewportShell>
        <p>본문</p>
      </PreviewViewportShell>,
    );
    expect(screen.getByRole('button', { name: /데스크톱 1440/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /태블릿 768/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /모바일 390/ })).toBeTruthy();
    expect(screen.getByTestId('preview-ruler')).toBeTruthy();
    expect(screen.getByTitle('데스크톱 미리보기')).toBeTruthy();
  });

  it('기기 전환 시 실제 iframe 너비가 바뀐다', () => {
    render(
      <PreviewViewportShell>
        <p>본문</p>
      </PreviewViewportShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: /모바일 390/ }));
    const frame = screen.getByTitle('모바일 미리보기') as HTMLIFrameElement;
    expect(frame.style.width).toBe('390px');
    expect(frame.getAttribute('src')).toContain('previewEmbed=1');
    expect(screen.getByText(/모바일 구간/)).toBeTruthy();
  });

  it('사용자 너비와 회전이 반영된다', () => {
    render(
      <PreviewViewportShell>
        <p>본문</p>
      </PreviewViewportShell>,
    );
    fireEvent.change(screen.getByLabelText('미리보기 너비 픽셀'), {
      target: { value: '800' },
    });
    expect(screen.getByTitle('사용자 너비 미리보기')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /태블릿 768/ }));
    fireEvent.click(screen.getByRole('button', { name: '기기 회전' }));
    const frame = screen.getByTitle('태블릿 미리보기') as HTMLIFrameElement;
    expect(frame.style.width).toBe('1024px');
  });

  it('너비 제한과 구간 라벨이 맞다', () => {
    expect(clampPreviewWidth(100)).toBe(320);
    expect(clampPreviewWidth(5000)).toBe(1920);
    expect(previewBreakpointLabel(390)).toBe('모바일 구간');
    expect(previewBreakpointLabel(768)).toBe('태블릿 구간');
    expect(previewBreakpointLabel(1440)).toBe('데스크톱 구간');
    expect(PREVIEW_DEVICE_PRESETS).toHaveLength(6);
  });
  it('너비 입력 중 숫자 키는 기기 단축키로 가로채지 않고 blur에서 clamp한다', () => {
    render(
      <PreviewViewportShell>
        <p>본문</p>
      </PreviewViewportShell>,
    );
    const input = screen.getByLabelText('미리보기 너비 픽셀');
    input.focus();
    fireEvent.keyDown(input, { key: '3' });
    // 모바일(390)로 전환되지 않아야 한다.
    expect(screen.queryByTitle('모바일 미리보기')).toBeNull();
    fireEvent.change(input, { target: { value: '50' } });
    // 입력 중에는 최소 너비로 튀지 않는다.
    expect((input as HTMLInputElement).value).toBe('50');
    fireEvent.blur(input);
    expect((input as HTMLInputElement).value).toBe('320');
  });

});
