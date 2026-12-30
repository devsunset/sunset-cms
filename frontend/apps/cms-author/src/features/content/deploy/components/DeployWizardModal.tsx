'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { APPROVAL_LINE_REQUIRED_CONFIRM } from '@/features/content/deploy/lib/ensure-approval-line-for-deploy';
import { checkDeploy, createDeploy } from '@/features/content/deploy/services/deploy';
import type {
  ApprovalLineMeResponse,
  DeployCheckResponse,
  DeployFlowType,
  DeployPriority,
} from '@/features/content/deploy/types';
import { DatetimeLocalField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconSearch, IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';
import { Button, cn,Select } from '@sunset/ui';

type WizardMode = 'DEPLOY' | 'CANCEL';

const CHECK_META: Record<string, { title: string; desc: string }> = {
  SEO_TITLE: { title: 'SEO 타이틀 설정', desc: '검색 엔진 노출용 제목' },
  SEO_DESCRIPTION: { title: 'SEO 설명문(Description)', desc: '검색 결과 요약 텍스트' },
  KEYWORDS: { title: '핵심 키워드(Keywords)', desc: '콘텐츠 핵심 태그 5개 이상' },
  GEO_TARGET: { title: 'GEO 타겟팅 정보', desc: '서비스 지역 설정 정보(전체)' },
};

type DeployWizardModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  /** 신청 성공 시(서버 저장 완료) 호출. 호출 측에서 상태 pill 갱신용 invalidate/refetch를 수행한다. */
  onSubmitted?: (params: Readonly<{ requestId: number; contentIds: readonly number[] }>) => void;
  mode: WizardMode;
  contentIds: readonly number[];
}>;

function ruleLabel(rule: 'ALL' | 'ANY') {
  return rule === 'ANY' ? '1명 승인' : '전원 승인';
}

function approverLabel(a: { username: string | null; userId: string }) {
  const name = (a.username ?? '').trim();
  const login = (a.userId ?? '').trim();
  if (name.length > 0 && login.length > 0) return `${name} (${login})`;
  return name || login || '—';
}

function StepHeader({ mode, step }: Readonly<{ mode: WizardMode; step: 1 | 2 | 3 }>) {
  if (mode === 'CANCEL') {
    return (
      <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">1</span>
        <span className="text-slate-900">발행 취소 정보 입력</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
      <span
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full',
          step === 1 ? 'bg-primary text-primary-foreground' : 'bg-slate-100 text-slate-500',
        )}
      >
        1
      </span>
      <span className={step === 1 ? 'text-slate-900' : 'text-slate-500'}>메타데이터 검증</span>
      <span className="text-slate-300">—</span>
      <span
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full',
          step === 2 ? 'bg-primary text-primary-foreground' : 'bg-slate-100 text-slate-500',
        )}
      >
        2
      </span>
      <span className={step === 2 ? 'text-slate-900' : 'text-slate-500'}>발행 정보 입력</span>
    </div>
  );
}

function Step1View(
  props: Readonly<{
    contentIds: readonly number[];
    checks: DeployCheckResponse[] | null;
    checking: boolean;
    onClose: () => void;
    onStartCheck: () => void;
    onNext: () => void;
    canNext: boolean;
  }>,
) {
  const router = useRouter();
  const mergedChecks = useMemo(() => {
    const out = new Map<string, { status: 'PASS' | 'FAIL' | 'WARN'; message: string | null }>();
    const order = { FAIL: 3, WARN: 2, PASS: 1 } as const;
    for (const res of props.checks ?? []) {
      for (const c of res.checks ?? []) {
        const prev = out.get(c.checkCode);
        if (!prev || order[c.status] > order[prev.status]) {
          out.set(c.checkCode, { status: c.status, message: c.message });
        } else if (prev.message == null && c.message != null) {
          out.set(c.checkCode, { status: prev.status, message: c.message });
        }
      }
    }
    return Array.from(out.entries()).map(([checkCode, v]) => ({ checkCode, ...v }));
  }, [props.checks]);

  const sortedChecks = useMemo(() => {
    const priority = Object.keys(CHECK_META);
    const rank = new Map(priority.map((c, i) => [c, i]));
    return [...mergedChecks].sort((a, b) => (rank.get(a.checkCode) ?? 999) - (rank.get(b.checkCode) ?? 999));
  }, [mergedChecks]);

  const openFirstContentEditor = () => {
    const id = props.contentIds?.[0];
    if (id == null) return;
    props.onClose();
    router.push(`/admin/content/contents/studio/${encodeURIComponent(String(id))}`);
  };

  const checkItems = useMemo(() => {
    if (props.checks == null) return null;
    if (sortedChecks.length > 0) return sortedChecks;
    return (props.checks?.[0]?.checks ?? []).map((c) => ({
      checkCode: c.checkCode,
      status: c.status,
      message: c.message,
    }));
  }, [props.checks, sortedChecks]);

  const stylesForStatus = (status: 'PASS' | 'FAIL' | 'WARN') => {
    if (status === 'FAIL') {
      return {
        border: 'border-border bg-muted',
        iconWrap: 'bg-muted text-rose-700',
        actionClass: 'border-border bg-rose-600 text-white hover:bg-rose-600',
        showAlertIcon: true,
      } as const;
    }
    if (status === 'WARN') {
      return {
        border: 'border-border bg-muted',
        iconWrap: 'bg-muted text-amber-800',
        actionClass: 'border-border bg-muted0 text-white hover:bg-muted0',
        showAlertIcon: false,
      } as const;
    }
    return {
      border: 'border-slate-100 bg-white',
      iconWrap: 'bg-muted text-emerald-700',
      actionClass: '',
      showAlertIcon: false,
    } as const;
  };

  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-xl border border-border bg-muted px-4 py-3 text-xs text-foreground">
        발행 전 SEO 및 GEO 정보 등 필수 메타데이터가 올바르게 입력되었는지 확인합니다.
      </div>
      <div className="space-y-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs font-semibold text-slate-700">검증 항목</p>
          <div className="mt-2 space-y-2">
            {props.checks == null ? (
              <p className="text-xs text-slate-500">{props.checking ? '검증 중…' : '검증을 시작하세요.'}</p>
            ) : null}
            {checkItems?.map((c) => {
              const meta = CHECK_META[c.checkCode];
              const title = meta?.title ?? c.checkCode;
              const desc = meta?.desc ?? (c.message ?? '');
              const s = stylesForStatus(c.status);

              return (
                <div
                  key={c.checkCode}
                  className={cn('flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5', s.border)}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={cn('inline-flex h-9 w-9 items-center justify-center rounded-full', s.iconWrap)}>
                      <IconSearch className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900" title={title}>{title}</p>
                      <p className="truncate text-xs text-slate-500" title={desc}>{desc}</p>
                    </div>
                  </div>

                  {c.status === 'PASS' ? (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <IconCheck className="h-4 w-4" />
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn('h-8 rounded-full px-3 text-xs font-semibold', s.actionClass)}
                      onClick={openFirstContentEditor}
                      title="콘텐츠 편집 화면에서 메타데이터를 입력합니다."
                    >
                      {s.showAlertIcon ? <IconX className="mr-1 h-4 w-4" /> : null}
                      입력하기
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-lg"
            disabled={props.checking}
            onClick={props.onStartCheck}
          >
            검증 시작
          </Button>
          <Button type="button" className="rounded-lg" disabled={!props.canNext} onClick={props.onNext}>
            다음 단계 →
          </Button>
        </div>
      </div>
    </div>
  );
}

function Step2View( // NOSONAR - wizard step UI branches by mode/schedule state
  props: Readonly<{
    mode: WizardMode;
    approvalLine: ApprovalLineMeResponse | null;
    priority: DeployPriority;
    setPriority: (v: DeployPriority) => void;
    scheduleMode: 'NOW' | 'SCHEDULE';
    setScheduleMode: (v: 'NOW' | 'SCHEDULE') => void;
    scheduleAt: string;
    setScheduleAt: (v: string) => void;
    message: string;
    setMessage: (v: string) => void;
    canSubmit: boolean;
    submitting: boolean;
    onBack: () => void;
    onSubmit: () => void;
    showBack?: boolean;
  }>,
) {
  const showBack = props.showBack ?? true;
  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-700">
            {props.mode === 'CANCEL' ? '발행 취소 우선순위' : '발행 우선순위'}
          </p>
          <Select
            className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            value={props.priority}
            onChange={(e) => props.setPriority(e.target.value === 'URGENT' ? 'URGENT' : 'NORMAL')}
          >
            <option value="NORMAL">일반</option>
            <option value="URGENT">긴급</option>
          </Select>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-700">
            {props.mode === 'CANCEL' ? '발행 취소 일정 설정' : '발행 일정 설정'}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={cn(
                'flex-1 rounded-lg border px-3 py-2 text-center',
                props.scheduleMode === 'NOW'
                  ? 'border-foreground/40 bg-accent text-foreground'
                  : 'border-slate-200 bg-white text-slate-700',
              )}
              onClick={() => props.setScheduleMode('NOW')}
            >
              <div className="flex flex-col items-center gap-1">
                <span className="text-sm font-semibold">
                  {props.mode === 'CANCEL' ? '즉시 취소' : '즉시 발행'}
                </span>
                <span
                  className={cn(
                    'text-[11px]',
                    props.scheduleMode === 'NOW' ? 'text-foreground' : 'text-slate-500',
                  )}
                >
                  {props.mode === 'CANCEL'
                    ? '승인 즉시 발행 취소 프로세스 시작'
                    : '승인 즉시 발행 프로세스 시작'}
                </span>
              </div>
            </button>
            <button
              type="button"
              className={cn(
                'flex-1 rounded-lg border px-3 py-2 text-center',
                props.scheduleMode === 'SCHEDULE'
                  ? 'border-foreground/40 bg-accent text-foreground'
                  : 'border-slate-200 bg-white text-slate-700',
              )}
              onClick={() => props.setScheduleMode('SCHEDULE')}
            >
              <div className="flex flex-col items-center gap-1">
                <span className="text-sm font-semibold">
                  {props.mode === 'CANCEL' ? '예약 취소' : '예약 발행'}
                </span>
                <span
                  className={cn(
                    'text-[11px]',
                    props.scheduleMode === 'SCHEDULE' ? 'text-foreground' : 'text-slate-500',
                  )}
                >
                  {props.mode === 'CANCEL' ? '원하는 시간에 자동 취소' : '원하는 시간에 자동 발행'}
                </span>
              </div>
            </button>
          </div>
          {props.scheduleMode === 'SCHEDULE' ? (
            <div className="mt-2">
              <DatetimeLocalField
                label={props.mode === 'CANCEL' ? '예약 취소 시각' : '예약 발행 시각'}
                value={props.scheduleAt}
                onChange={props.setScheduleAt}
                timePreset="end"
                labelClassName="gap-0.5"
                labelSpanClassName="text-xs"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold text-slate-700">
          요청 사유 <span className="text-rose-600">*</span>
        </p>
        <textarea
          className="mt-2 min-h-24 w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm"
          placeholder={
            props.mode === 'CANCEL'
              ? '발행 취소 승인권자에게 전달할 요청 사유를 입력하세요.'
              : '발행 승인권자에게 전달할 요청 사유를 입력하세요.'
          }
          value={props.message}
          onChange={(e) => props.setMessage(e.target.value)}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold text-slate-700">결재라인</p>
        <div className="mt-2 space-y-2 text-sm">
          {props.approvalLine?.stages.map((s) => (
            <div key={s.stageNo} className="rounded-lg border border-slate-100 px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">{s.stageNo}단계</span>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                    s.rule === 'ALL'
                      ? 'border-foreground/40 bg-accent text-foreground'
                      : 'border-border bg-muted text-amber-700',
                  )}
                >
                  {ruleLabel(s.rule)}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{s.approvers.map(approverLabel).join(', ')}</p>
            </div>
          )) ?? <p className="text-xs text-slate-500">결재라인을 불러오는 중…</p>}
        </div>
      </div>

      <div className="flex items-center justify-between">
        {showBack ? (
          <Button type="button" variant="outline" className="rounded-lg" onClick={props.onBack}>
            이전으로
          </Button>
        ) : (
          <div />
        )}
        <Button
          type="button"
          className="rounded-lg"
          disabled={!props.canSubmit || props.submitting}
          onClick={props.onSubmit}
        >
          {props.mode === 'CANCEL' ? '발행 취소 승인 신청' : '최종 승인 신청'}
        </Button>
      </div>
    </div>
  );
}

function Step3View(props: Readonly<{ mode: WizardMode }>) {
  return (
    <div className="mt-10 flex flex-col items-center justify-center gap-4 pb-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-emerald-700">
        <span className="text-3xl">✓</span>
      </div>
      <h3 className="text-xl font-bold text-slate-900">
        {props.mode === 'CANCEL' ? '발행 취소 요청이 완료되었습니다' : '발행 승인 요청이 완료되었습니다'}
      </h3>
      <p className="max-w-md text-sm text-slate-600">
        결재 진행 상태는 콘텐츠 발행·취소 관리 화면에서 확인할 수 있습니다.
      </p>
    </div>
  );
}

export function DeployWizardModal({ open, onClose, onSubmitted, mode, contentIds }: DeployWizardModalProps) {
  const router = useRouter();
  const { push: toast } = useToast();
  const initialStep = mode === 'CANCEL' ? 2 : 1;
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [checks, setChecks] = useState<DeployCheckResponse[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [priority, setPriority] = useState<DeployPriority>('NORMAL');
  const [scheduleMode, setScheduleMode] = useState<'NOW' | 'SCHEDULE'>('NOW');
  const [scheduleAt, setScheduleAt] = useState<string>(''); // yyyy-mm-ddThh:mm
  const [message, setMessage] = useState('');

  const [approvalLine, setApprovalLine] = useState<ApprovalLineMeResponse | null>(null);
  const submittedOnceRef = useRef(false);

  const requestType: DeployFlowType = useMemo(() => {
    if (mode === 'CANCEL') {
      return scheduleMode === 'SCHEDULE' ? 'SCHEDULE_CANCEL' : 'CANCEL';
    }
    return scheduleMode === 'SCHEDULE' ? 'SCHEDULE_DEPLOY' : 'DEPLOY';
  }, [mode, scheduleMode]);

  const canGoNext = useMemo(() => {
    if (step === 1) return checks != null;
    if (step === 2) {
      const reasonOk = message.trim().length > 0;
      if (!reasonOk) return false;
      if (scheduleMode === 'SCHEDULE') return scheduleAt.trim().length > 0;
      return true;
    }
    return false;
  }, [checks, message, scheduleAt, scheduleMode, step]);

  const resetState = () => {
    setStep(initialStep);
    setChecks(null);
    setPriority('NORMAL');
    setScheduleMode('NOW');
    setScheduleAt('');
    setMessage('');
    setApprovalLine(null);
  };

  const loadApprovalLine = async () => {
    const res = await apiFetchJson<ApprovalLineMeResponse>('/api/admin/content/approval-lines/me');
    if (!res.success) throw new Error(res.message ?? '결재 라인을 불러오지 못했습니다.');
    const line = res.data ?? { approvalLineId: null, scopeType: 'USER_DEFAULT', stages: [] };
    setApprovalLine(line);

    if (line.stages.length === 0) {
      const go = await confirmAction(APPROVAL_LINE_REQUIRED_CONFIRM);
      if (go) {
        closeWizard();
        router.push('/admin/content/approvers');
      }
      return false;
    }

    return true;
  };

  const runDeployChecks = async () => {
    setChecking(true);
    try {
      const checkRes = await checkDeploy(contentIds);
      if (!checkRes.success) throw new Error(checkRes.message ?? '메타데이터 검증에 실패했습니다.');
      setChecks(checkRes.data ?? []);
    } finally {
      setChecking(false);
    }
  };

  const closeWizard = () => {
    onClose();
    if (step === 3) {
      router.refresh();
    }
    submittedOnceRef.current = false;
    resetState();
  };

  const prevOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (!open || wasOpen) return;

    // 모달이 다시 열릴 때 이전 step(완료 화면 등)을 재사용하지 않도록 항상 초기화
    resetState();

    // 결재라인만 미리 로드 (검증은 '검증 시작' 클릭 시에만 실행)
    void loadApprovalLine().catch((e) =>
      toast({
        title: '검증 실패',
        description: e instanceof Error ? e.message : '요청 실패',
        variant: 'warning',
      }),
    );
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  return (
    <ModalShell
      open={open}
      onClose={closeWizard}
      ariaLabelledBy="deploy-wizard-title"
      innerClassName="w-[min(100vw-2rem,50rem)] max-w-[calc(100vw-2rem)]"
    >
      <div className="flex max-h-[min(92dvh,56rem)] min-w-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id="deploy-wizard-title" className="text-sm font-semibold text-slate-900">
              {mode === 'CANCEL' ? '콘텐츠 발행 취소 요청' : '콘텐츠 발행 승인 요청'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">대상 콘텐츠: {contentIds.length}건</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={closeWizard}>
            닫기
          </Button>
        </div>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scroll-pb-8 px-5 pb-8 pt-4">
          <StepHeader mode={mode} step={step} />

          {mode === 'DEPLOY' && step === 1 ? (
            <Step1View
              contentIds={contentIds}
              checks={checks}
              checking={checking}
              onClose={closeWizard}
              canNext={canGoNext}
              onNext={() => setStep(2)}
              onStartCheck={() =>
                void runDeployChecks().catch((e) =>
                  toast({
                    title: '검증 실패',
                    description: e instanceof Error ? e.message : '요청 실패',
                    variant: 'warning',
                  }),
                )
              }
            />
          ) : null}

          {step === 2 ? (
            <Step2View
              mode={mode}
              approvalLine={approvalLine}
              priority={priority}
              setPriority={setPriority}
              scheduleMode={scheduleMode}
              setScheduleMode={setScheduleMode}
              scheduleAt={scheduleAt}
              setScheduleAt={setScheduleAt}
              message={message}
              setMessage={setMessage}
              canSubmit={canGoNext}
              submitting={submitting}
              onBack={() => setStep(initialStep === 1 ? 1 : 2)}
              showBack={mode === 'DEPLOY'}
              onSubmit={() => {
                void (async () => {
                  setSubmitting(true);
                  try {
                    const scheduleOut =
                      scheduleMode === 'SCHEDULE'
                        ? new Date(scheduleAt).toISOString()
                        : null;
                    const res = await createDeploy({
                      requestType,
                      priority,
                      scheduleAt: scheduleOut,
                      message: message.trim(),
                      contentIds: contentIds as number[],
                    });
                    if (!res.success) throw new Error(res.message ?? '발행 신청에 실패했습니다.');
                    const requestId = res.data?.id;
                    if (!submittedOnceRef.current && typeof requestId === 'number' && requestId > 0) {
                      submittedOnceRef.current = true;
                      onSubmitted?.({ requestId, contentIds });
                    }
                    setStep(3);
                  } catch (e) {
                    toast({
                      title: '발행 신청 실패',
                      description: e instanceof Error ? e.message : '요청 실패',
                      variant: 'warning',
                    });
                  } finally {
                    setSubmitting(false);
                  }
                })();
              }}
            />
          ) : null}

          {step === 3 ? (
            <div>
              <Step3View
                mode={mode}
              />
            </div>
          ) : null}
        </div>
      </div>
    </ModalShell>
  );
}
