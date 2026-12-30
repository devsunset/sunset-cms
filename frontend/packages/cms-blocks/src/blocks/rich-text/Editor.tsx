'use client';

import { FieldErrorText, RequiredMark } from '../../shared/Required';
import { isBlankRichTextHtml } from '../../shared/validation';
import type { BlockEditorProps, RichTextBlockData } from '../../types';
import { LexicalBodyEditor } from './LexicalBodyEditor';

export function RichTextBlockEditor({ data, onChange }: BlockEditorProps<RichTextBlockData>) {
  const isBlank = isBlankRichTextHtml(data.html);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
        <span>본문</span>
        <RequiredMark />
      </div>
      <LexicalBodyEditor
        value={data.html}
        onChange={(nextHtml) => {
          onChange({ ...data, html: nextHtml });
        }}
      />
      {isBlank ? <FieldErrorText>본문은 필수 입력입니다.</FieldErrorText> : null}
    </div>
  );
}
