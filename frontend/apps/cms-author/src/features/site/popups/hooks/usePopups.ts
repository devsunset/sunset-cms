import { useMemo } from 'react';

import { POPUP_CHANNEL_OPTIONS, POPUP_CONTENT_TYPE_OPTIONS } from '@/features/site/popups/lib/popup-form-constants';
import { createPopup, deletePopup, fetchPopups, updatePopup } from '@/features/site/popups/services/popups';
import type { PopupWriteRequest } from '@/features/site/popups/types';
import type { CrudField } from '@/shared/types/crud-field';

const popupFields: readonly CrudField[] = [
  { key: 'title', label: '제목', required: true },
  { key: 'channel', label: '노출 채널', required: true, type: 'select', options: POPUP_CHANNEL_OPTIONS },
  { key: 'targetPath', label: '대상 경로' },
  { key: 'contentType', label: '팝업 본문 형태', required: true, type: 'select', options: POPUP_CONTENT_TYPE_OPTIONS },
  { key: 'bodyHtml', label: 'HTML 본문' },
  { key: 'imageUrl', label: '이미지 URL' },
  { key: 'linkUrl', label: '링크 URL' },
  {
    key: 'dismissPolicy',
    label: '다시보지않기 정책',
    type: 'select',
    options: [
      { value: 'NONE', label: '사용 안함' },
      { value: 'ONE_DAY', label: '오늘 하루' },
      { value: 'DAYS', label: '지정 기간' },
      { value: 'UNTIL_END', label: '노출 종료일까지' },
    ],
  },
  { key: 'dismissDays', label: '지정 기간(일)', type: 'number' },
  { key: 'priority', label: '우선순위', type: 'number' },
  { key: 'active', label: '사용 여부', type: 'checkbox' },
];

export function usePopups() {
  const fields = useMemo(() => popupFields, []);

  const api = useMemo(
    () => ({
      list: fetchPopups,
      create: (body: PopupWriteRequest) => createPopup(body),
      update: (id: string, body: PopupWriteRequest) => updatePopup(id, body),
      remove: (id: string) => deletePopup(id),
    }),
    [],
  );

  return { fields, api };
}
