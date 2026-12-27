'use client';

import { useEffect, useState } from 'react';

import { FormFieldLabel } from '@/shared/components/field-label';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconDownload, IconX } from '@/shared/components/ui-icons';

import { Button } from '@sunset/ui';

type ExportReasonDialogProps = Readonly<{
  open: boolean;
  title: string;
  confirmLabel?: string;
  thresholdHint?: string;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}>;

export function ExportReasonDialog({
  open,
  title,
  confirmLabel = '다운로드',
  thresholdHint,
  onClose,
  onConfirm,
}: ExportReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
    }
  }, [open]);

  const submit = async () => {
    const t = reason.trim();
    if (t.length === 0 || busy) return;
    setBusy(true);
    try {
      await onConfirm(t);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell open={open} ariaLabelledBy="export-reason-dialog-title" onClose={onClose} innerClassName="w-[min(100vw-2rem,28rem)] max-w-[calc(100vw-2rem)]">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        <h2 id="export-reason-dialog-title" className="text-base font-semibold text-slate-900">
          {title}
        </h2>
        {thresholdHint != null && thresholdHint.length > 0 ? (
          <p className="mt-2 text-xs text-slate-600">{thresholdHint}</p>
        ) : null}
        <label className="mt-3 block" htmlFor="export-reason-input">
          <FormFieldLabel required className="text-sm font-medium text-slate-800">
            다운로드 사유
          </FormFieldLabel>
          <textarea
            id="export-reason-input"
            className="mt-1 w-full min-h-[5rem] rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none ring-blue-500/30 focus:ring-2"
            placeholder="사유를 입력하세요."
            value={reason}
            maxLength={2000}
            required
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <p className="mt-1 text-right text-[11px] text-slate-500">{reason.trim().length} / 2000</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={onClose} disabled={busy}>
            <IconX />
            취소
          </Button>
          <Button
            type="button"
            size="sm"
            className="rounded-lg"
            onClick={() => void submit()}
            disabled={busy || reason.trim().length === 0}
          >
            <IconDownload />
            {busy ? '처리 중…' : confirmLabel}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
