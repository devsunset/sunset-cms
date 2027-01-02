'use client';

import { useState } from 'react';

import {
  bindingFormSections,
  bindingTemplateKind,
  type BindingValues,
  FEATURES_MAX,
  HOME_SECTION_OPTIONS,
  type HomeSectionKey,
  isHomeSectionsDefault,
  LIST_STYLE_OPTIONS,
  PAGE_SIZE_DEFAULT,
  PAGE_SIZE_MAX,
  PAGE_SIZE_MIN,
  parseBindingParamsJson,
  patchBindingString,
  patchBindingValue,
  patchItemString,
  QUICK_LINKS_MAX,
  readBindingItems,
  readBindingString,
  readHomeSections,
  readItemString,
  STATS_MAX,
  validateBindingParams,
} from '@/features/content/content/lib/binding-params-form';
import { AdminImageAssetPickerModal } from '@/shared/components/admin-pickers/AdminImageAssetPickerModal';
import {
  IconChevronDown,
  IconChevronUp,
  IconGrid,
  IconPlus,
  IconTrash,
} from '@/shared/components/UiIcons';
import { assetPreviewUrl } from '@/shared/lib/asset-publish-url';

import { Button, cn, Input, Select } from '@sunset/ui';

/**
 * 템플릿(binding_ref)별 `binding_params` 설정 폼.
 * publish 화면이 실제로 쓰는 키만 보여 주고, 고급 모드에서 JSON을 직접 편집할 수 있다.
 * 값은 노드 폼 상태(bindingParams)에 즉시 반영되며 저장 시 정리된다.
 */

const FIELD_CLASS =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900';
const LABEL_CLASS = 'block text-xs font-medium text-slate-600';
const HELP_CLASS = 'text-xs text-slate-500';

type EditorProps = Readonly<{
  bindingRef: string | null;
  bindingParams: BindingValues | null;
  onChange: (next: BindingValues | null) => void;
}>;

function TextField({
  label,
  value,
  placeholder,
  help,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  placeholder?: string;
  help?: string;
  onChange: (value: string) => void;
}>) {
  return (
    <label className="block space-y-1">
      <span className={LABEL_CLASS}>{label}</span>
      <Input
        className={FIELD_CLASS}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {help ? <span className={cn(HELP_CLASS, 'block')}>{help}</span> : null}
    </label>
  );
}

function SectionTitle({ children }: Readonly<{ children: string }>) {
  return <h4 className="text-sm font-semibold text-slate-800">{children}</h4>;
}

type ItemFieldDef = Readonly<{
  key: string;
  label: string;
  placeholder?: string;
}>;

function ItemListEditor({
  title,
  help,
  items,
  fields,
  max,
  addLabel,
  onChange,
}: Readonly<{
  title: string;
  help: string;
  items: BindingValues[];
  fields: readonly ItemFieldDef[];
  max: number;
  addLabel: string;
  onChange: (items: BindingValues[]) => void;
}>) {
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle>{title}</SectionTitle>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={items.length >= max}
          onClick={() => onChange([...items, {}])}
        >
          <IconPlus className="mr-1" />
          {addLabel}
        </Button>
      </div>
      <p className={HELP_CLASS}>
        {help} 최대 {max}개까지 표시됩니다.
      </p>
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500">
          등록된 항목이 없습니다. 비워 두면 이 영역은 표시되지 않습니다.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li
              key={index}
              className="rounded-md border border-slate-200 bg-slate-50 p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {index + 1}번 항목
                </span>
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`${title} ${index + 1}번 위로`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <IconChevronUp />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`${title} ${index + 1}번 아래로`}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <IconChevronDown />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`${title} ${index + 1}번 삭제`}
                    onClick={() =>
                      onChange(items.filter((_, i) => i !== index))
                    }
                  >
                    <IconTrash />
                  </Button>
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.map((field) => (
                  <TextField
                    key={field.key}
                    label={field.label}
                    value={readItemString(item, field.key)}
                    placeholder={field.placeholder}
                    onChange={(value) =>
                      onChange(
                        items.map((entry, i) =>
                          i === index
                            ? patchItemString(entry, field.key, value)
                            : entry,
                        ),
                      )
                    }
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HomeSectionsEditor({
  params,
  onChange,
}: Readonly<{
  params: BindingValues | null;
  onChange: (next: BindingValues | null) => void;
}>) {
  const visible = readHomeSections(params);
  const isDefault = isHomeSectionsDefault(params);
  const hidden = HOME_SECTION_OPTIONS.filter(
    (option) => !visible.includes(option.key),
  );
  const labelOf = (key: HomeSectionKey): string =>
    HOME_SECTION_OPTIONS.find((option) => option.key === key)?.label ?? key;
  const apply = (next: HomeSectionKey[]) =>
    onChange(patchBindingValue(params, 'sections', next));
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= visible.length) return;
    const next = [...visible];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    apply(next);
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle>홈 섹션 표시·순서</SectionTitle>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isDefault}
          onClick={() =>
            onChange(patchBindingValue(params, 'sections', undefined))
          }
        >
          기본 순서로 되돌리기
        </Button>
      </div>
      <p className={HELP_CLASS}>
        {isDefault
          ? '현재 기본 구성(전체 섹션, 기본 순서)으로 표시됩니다. 순서를 바꾸거나 숨기면 설정이 저장됩니다.'
          : '아래 순서대로 표시됩니다. 숨긴 섹션은 홈에 나오지 않습니다.'}
      </p>
      <ul className="space-y-1">
        {visible.map((key, index) => (
          <li
            key={key}
            className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5"
          >
            <span className="text-sm text-slate-800">
              {index + 1}. {labelOf(key)}
            </span>
            <span className="flex gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`${labelOf(key)} 위로`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <IconChevronUp />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`${labelOf(key)} 아래로`}
                disabled={index === visible.length - 1}
                onClick={() => move(index, 1)}
              >
                <IconChevronDown />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={visible.length <= 1}
                onClick={() => apply(visible.filter((entry) => entry !== key))}
              >
                숨기기
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {hidden.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-xs text-slate-500">숨긴 섹션:</span>
          {hidden.map((option) => (
            <Button
              key={option.key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => apply([...visible, option.key])}
            >
              {option.label} 표시
            </Button>
          ))}
        </div>
      ) : null}

    </div>
  );
}

export function BindingParamsEditor({
  bindingRef,
  bindingParams,
  onChange,
}: EditorProps) {
  const kind = bindingTemplateKind(bindingRef);
  const sections = bindingFormSections(kind);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const errors = validateBindingParams(bindingParams, bindingRef);

  const patchString = (key: string, value: string) =>
    onChange(patchBindingString(bindingParams, key, value));
  const patchItems = (key: string, items: BindingValues[]) =>
    onChange(
      patchBindingValue(
        bindingParams,
        key,
        items.length > 0 ? items : undefined,
      ),
    );

  const openAdvanced = () => {
    setJsonText(
      bindingParams == null ? '' : JSON.stringify(bindingParams, null, 2),
    );
    setJsonError(null);
    setAdvancedOpen(true);
  };
  const applyJson = () => {
    const result = parseBindingParamsJson(jsonText);
    if (result.ok) {
      onChange(result.params);
      setJsonError(null);
      setAdvancedOpen(false);
    } else {
      setJsonError(result.error);
    }
  };

  const pageSizeValue = (() => {
    const raw =
      bindingParams == null
        ? undefined
        : new Map(Object.entries(bindingParams)).get('pageSize');
    return typeof raw === 'number' ? String(raw) : '';
  })();
  const listStyleValue = readBindingString(bindingParams, 'listStyle');
  const showSearchRaw =
    bindingParams == null
      ? undefined
      : new Map(Object.entries(bindingParams)).get('showSearch');
  let showSearchValue = '';
  if (showSearchRaw === false) showSearchValue = 'false';
  if (showSearchRaw === true) showSearchValue = 'true';

  return (
    <div className="space-y-4 rounded-md border border-slate-200 p-3 md:col-span-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle>템플릿 설정</SectionTitle>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={advancedOpen}
          onClick={() =>
            advancedOpen ? setAdvancedOpen(false) : openAdvanced()
          }
        >
          {advancedOpen ? '고급(JSON) 닫기' : '고급(JSON) 편집'}
        </Button>
      </div>

      {kind === 'unknown' ? (
        <p className={HELP_CLASS}>
          이 화면 키는 전용 설정 폼이 없습니다. 필요한 설정은 고급(JSON)
          편집으로 입력하세요.
        </p>
      ) : null}
      {kind === 'home' ? (
        <p className={HELP_CLASS}>
          홈 히어로 문구와 섹션 순서·지표·기능 소개를 여기서 조정합니다.
          비워 두면 기본 문구가 표시됩니다.
        </p>
      ) : null}

      {sections.hero || sections.listHeader ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="상단 라벨(eyebrow)"
            value={readBindingString(bindingParams, 'eyebrow')}
            placeholder="예: Service"
            onChange={(value) => patchString('eyebrow', value)}
          />
          <TextField
            label="제목"
            value={readBindingString(bindingParams, 'title')}
            placeholder="비워 두면 노드 이름·기본 문구 사용"
            onChange={(value) => patchString('title', value)}
          />
          {kind === 'home' ? (
            <div className="sm:col-span-2">
              <TextField
                label="부제목"
                value={readBindingString(bindingParams, 'subtitle')}
                placeholder="제목 아래 큰 문구. 비워 두면 기본 문구 사용"
                onChange={(value) => patchString('subtitle', value)}
              />
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <label className="block space-y-1">
              <span className={LABEL_CLASS}>설명</span>
              <textarea
                className="min-h-16 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                value={readBindingString(bindingParams, 'description')}
                placeholder="제목 아래에 표시되는 설명"
                onChange={(e) => patchString('description', e.target.value)}
              />
            </label>
          </div>
          {sections.hero ? (
            <>
              <div className="sm:col-span-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <TextField
                      label="히어로 이미지"
                      value={readBindingString(bindingParams, 'heroImageUrl')}
                      placeholder="자산에서 선택하거나 /assets/{storageUuid}/hero.jpg, https://… 입력"
                      help="자산 관리(DAM)에서 고르면 공개 경로로 저장됩니다. 직접 입력은 내부 경로 또는 https 주소만 사용할 수 있습니다."
                      onChange={(value) => patchString('heroImageUrl', value)}
                    />
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="inline-flex items-center gap-1.5"
                      onClick={() => setAssetPickerOpen(true)}
                    >
                      <IconGrid className="h-4 w-4" />
                      자산에서 선택
                    </Button>
                    {readBindingString(bindingParams, 'heroImageUrl').length >
                    0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => patchString('heroImageUrl', '')}
                      >
                        이미지 지우기
                      </Button>
                    ) : null}
                  </div>
                </div>
                {readBindingString(bindingParams, 'heroImageUrl').length > 0 ? (
                  // 운영자 지정 이미지 미리보기(next/image 도메인 제한 회피).
                  // 공개 자산 경로는 Author 미리보기 경로로 바꿔 표시한다.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={assetPreviewUrl(
                      readBindingString(bindingParams, 'heroImageUrl'),
                    )}
                    alt="히어로 이미지 미리보기"
                    className="mt-2 aspect-[16/10] w-40 rounded-md border border-slate-200 object-cover"
                  />
                ) : null}
              </div>
              <TextField
                label="주 버튼 문구"
                value={readBindingString(bindingParams, 'ctaLabel')}
                placeholder="예: 시작하기"
                onChange={(value) => patchString('ctaLabel', value)}
              />
              <TextField
                label="주 버튼 링크"
                value={readBindingString(bindingParams, 'ctaHref')}
                placeholder="예: /menu3"
                onChange={(value) => patchString('ctaHref', value)}
              />
              <TextField
                label="보조 버튼 문구"
                value={readBindingString(bindingParams, 'secondaryLabel')}
                placeholder="예: 소개 보기"
                onChange={(value) => patchString('secondaryLabel', value)}
              />
              <TextField
                label="보조 버튼 링크"
                value={readBindingString(bindingParams, 'secondaryHref')}
                placeholder="예: /menu1"
                onChange={(value) => patchString('secondaryHref', value)}
              />
            </>
          ) : null}
        </div>
      ) : null}

      {sections.listOptions ? (
        <div className="space-y-2">
          <SectionTitle>목록 표시</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className={LABEL_CLASS}>목록 형태</span>
              <Select
                className={FIELD_CLASS}
                aria-label="목록 형태"
                value={listStyleValue}
                onChange={(e) =>
                  onChange(
                    patchBindingValue(
                      bindingParams,
                      'listStyle',
                      e.target.value.length > 0 ? e.target.value : undefined,
                    ),
                  )
                }
              >
                {LIST_STYLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <span className={cn(HELP_CLASS, 'block')}>
                템플릿 키보다 우선 적용됩니다.
              </span>
            </label>
            <label className="block space-y-1">
              <span className={LABEL_CLASS}>페이지당 개수</span>
              <Input
                className={FIELD_CLASS}
                type="number"
                min={PAGE_SIZE_MIN}
                max={PAGE_SIZE_MAX}
                step={1}
                value={pageSizeValue}
                placeholder={`기본 ${PAGE_SIZE_DEFAULT}`}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  onChange(
                    patchBindingValue(
                      bindingParams,
                      'pageSize',
                      raw.length > 0 ? Number(raw) : undefined,
                    ),
                  );
                }}
              />
              <span className={cn(HELP_CLASS, 'block')}>
                {PAGE_SIZE_MIN}~{PAGE_SIZE_MAX}, 비우면 기본 {PAGE_SIZE_DEFAULT}
                개
              </span>
            </label>
            <label className="block space-y-1">
              <span className={LABEL_CLASS}>목록 검색</span>
              <Select
                className={FIELD_CLASS}
                aria-label="목록 검색"
                value={showSearchValue}
                onChange={(e) =>
                  onChange(
                    patchBindingValue(
                      bindingParams,
                      'showSearch',
                      e.target.value.length > 0
                        ? e.target.value === 'true'
                        : undefined,
                    ),
                  )
                }
              >
                <option value="">기본(표시)</option>
                <option value="true">표시</option>
                <option value="false">숨기기</option>
              </Select>
            </label>
          </div>
        </div>
      ) : null}

      {sections.homeSections ? (
        <HomeSectionsEditor params={bindingParams} onChange={onChange} />
      ) : null}

      {sections.quickLinks ? (
        <ItemListEditor
          title="바로가기"
          help="이름과 링크를 함께 입력한 항목만 표시됩니다."
          items={readBindingItems(bindingParams, 'quickLinks')}
          max={QUICK_LINKS_MAX}
          addLabel="바로가기 추가"
          fields={[
            { key: 'label', label: '이름', placeholder: '예: 예금' },
            { key: 'href', label: '링크', placeholder: '예: /service/deposit' },
            { key: 'description', label: '설명(선택)' },
          ]}
          onChange={(items) => patchItems('quickLinks', items)}
        />
      ) : null}

      {sections.features ? (
        <ItemListEditor
          title="기능 소개"
          help="제목을 입력한 항목만 표시됩니다."
          items={readBindingItems(bindingParams, 'features')}
          max={FEATURES_MAX}
          addLabel="기능 추가"
          fields={[
            { key: 'title', label: '제목' },
            { key: 'description', label: '설명' },
            { key: 'href', label: '링크(선택)', placeholder: '예: /menu3' },
            {
              key: 'label',
              label: '링크 문구(선택)',
              placeholder: '예: 자세히 보기',
            },
          ]}
          onChange={(items) => patchItems('features', items)}
        />
      ) : null}

      {sections.stats ? (
        <ItemListEditor
          title="지표"
          help="값과 설명을 함께 입력한 항목만 표시됩니다."
          items={readBindingItems(bindingParams, 'stats')}
          max={STATS_MAX}
          addLabel="지표 추가"
          fields={[
            { key: 'value', label: '값', placeholder: '예: 5종' },
            { key: 'label', label: '설명', placeholder: '예: 기본 템플릿' },
          ]}
          onChange={(items) => patchItems('stats', items)}
        />
      ) : null}

      {errors.length > 0 ? (
        <ul className="space-y-1" role="alert">
          {errors.map((error) => (
            <li key={error} className="text-destructive text-xs">
              {error}
            </li>
          ))}
        </ul>
      ) : null}

      {advancedOpen ? (
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className={LABEL_CLASS}>binding_params JSON</span>
            <textarea
              className="h-48 w-full rounded-md border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900"
              value={jsonText}
              placeholder={'{\n  "title": "서비스"\n}'}
              spellCheck={false}
              onChange={(e) => setJsonText(e.target.value)}
            />
          </label>
          <p className={HELP_CLASS}>
            적용하면 위 폼 값도 함께 바뀝니다. 폼이 다루지 않는 키는 그대로
            보존됩니다. 비워서 적용하면 설정을 모두 지웁니다.
          </p>
          {jsonError ? (
            <p className="text-destructive text-xs" role="alert">
              {jsonError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAdvancedOpen(false)}
            >
              취소
            </Button>
            <Button type="button" size="sm" onClick={applyJson}>
              JSON 적용
            </Button>
          </div>
        </div>
      ) : null}

      <AdminImageAssetPickerModal
        open={assetPickerOpen}
        onClose={() => setAssetPickerOpen(false)}
        urlMode="publish"
        onPick={(url) => patchString('heroImageUrl', url)}
      />
    </div>
  );
}
