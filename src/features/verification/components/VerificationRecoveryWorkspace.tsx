'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  QrCode,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { AgentTraceTimeline } from '@/components/shared/AgentTraceTimeline';
import { CampusZoneBadge } from '@/components/shared/CampusZoneBadge';
import { ConfidenceMeter } from '@/components/shared/ConfidenceMeter';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormErrorAlert } from '@/components/shared/FormErrorAlert';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { PublicMatchDTO } from '@/features/matching/schemas';
import type {
  PublicVerificationSessionDTO,
  SubmitVerificationAnswer,
} from '@/features/verification/schemas';
import { PICKUP_DESKS } from '@/lib/campusZones';
import { formatDateTime } from '@/lib/dateUtils';
import { getErrorMessage } from '@/lib/utils';

interface VerificationRecoveryWorkspaceProps {
  matches: PublicMatchDTO[];
  activeMatchId: string | null;
  onSelectMatch: (matchId: string) => void;
  onStartVerification: (matchId: string) => Promise<PublicVerificationSessionDTO>;
  onSubmitVerification: (
    sessionId: string,
    answers: SubmitVerificationAnswer[],
  ) => Promise<PublicVerificationSessionDTO>;
  onScheduleRecovery: (
    matchId: string,
    pickupDesk: string,
    pickupTime: string,
  ) => Promise<unknown>;
  onCompleteRecovery: (
    matchId: string,
    handoffCode: string,
    verifiedByStaff: string,
  ) => Promise<unknown>;
}

export function VerificationRecoveryWorkspace({
  matches,
  activeMatchId,
  onSelectMatch,
  onStartVerification,
  onSubmitVerification,
  onScheduleRecovery,
  onCompleteRecovery,
}: VerificationRecoveryWorkspaceProps) {
  const activeMatch =
    matches.find((m) => m.id === activeMatchId) ?? matches[0] ?? null;

  const [session, setSession] = useState<PublicVerificationSessionDTO | null>(
    null,
  );
  const [answersById, setAnswersById] = useState<Record<string, string>>({});
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pickupDesk, setPickupDesk] = useState<string>(PICKUP_DESKS[0]!);
  const [pickupTime, setPickupTime] = useState<string>(
    'Today · 4:00 PM – 6:00 PM',
  );
  const [staffName, setStaffName] = useState<string>('Campus Security Steward');

  useEffect(() => {
    setSession(null);
    setAnswersById({});
    setErrorMsg(null);
  }, [activeMatch?.id]);

  if (!activeMatch) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Ownership Verification & Recovery Desk"
          description="Autonomous challenge questions protect found items from false claims before issuing QR handoff passes."
        />
        <EmptyState
          icon={ShieldCheck}
          title="No matches available for verification"
          description="Submit a Lost or Found report first so the Matching Detective can pair candidates."
        />
      </div>
    );
  }

  async function handleGenerateQuestions() {
    if (!activeMatch) return;
    setStarting(true);
    setErrorMsg(null);
    try {
      const created = await onStartVerification(activeMatch.id);
      setSession(created);
      const initialAnswers: Record<string, string> = {};
      for (const q of created.questions) {
        initialAnswers[q.id] = '';
      }
      setAnswersById(initialAnswers);
    } catch (error) {
      const msg = getErrorMessage(error);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setStarting(false);
    }
  }

  async function handleSubmitAnswers(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;

    const payload: SubmitVerificationAnswer[] = session.questions.map((q) => ({
      questionId: q.id,
      answer: (answersById[q.id] ?? '').trim(),
    }));

    if (payload.some((a) => a.answer.length === 0)) {
      setErrorMsg('Please answer all ownership verification questions.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const updated = await onSubmitVerification(session.id, payload);
      setSession(updated);
    } catch (error) {
      const msg = getErrorMessage(error);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSchedulePickup(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMatch) return;
    setScheduling(true);
    setErrorMsg(null);
    try {
      await onScheduleRecovery(activeMatch.id, pickupDesk, pickupTime);
    } catch (error) {
      const msg = getErrorMessage(error);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setScheduling(false);
    }
  }

  async function handleConfirmHandover() {
    if (!activeMatch?.recoveryHandoff) return;
    setCompleting(true);
    try {
      await onCompleteRecovery(
        activeMatch.id,
        activeMatch.recoveryHandoff.handoffCode,
        staffName.trim() || 'Campus Security Steward',
      );
      setConfirmOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCompleting(false);
    }
  }

  const handoff = activeMatch.recoveryHandoff;
  const verificationSummary = activeMatch.verificationSummary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ownership Verification & Recovery Desk"
        description="Verify private distinguishing clues without exposing hidden records, then issue a one-time QR Handoff Pass."
      />

      {/* Match Switcher */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <label
          htmlFor="active-match-select"
          className="text-sm font-medium text-slate-200"
        >
          Active Case:
        </label>
        <div className="min-w-[280px] flex-1 max-w-md">
          <Select value={activeMatch.id} onValueChange={onSelectMatch}>
            <SelectTrigger id="active-match-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {matches.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.lostItem.title} ({m.overallScore}% · {m.status})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <StatusBadge status={activeMatch.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Verification Gate */}
        <section
          aria-labelledby="verification-gate-heading"
          className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="verification-gate-heading"
                className="text-base font-semibold text-slate-100"
              >
                Step 1 · Autonomous Ownership Verification
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                Matched Found Item: <strong className="text-slate-100">{activeMatch.foundItem.title}</strong>
              </p>
            </div>
            <CampusZoneBadge zoneId={activeMatch.foundItem.zoneId} />
          </div>

          <FormErrorAlert message={errorMsg} />

          {/* Evaluation Result Banner (aria-live) */}
          <div aria-live="polite">
            {verificationSummary ? (
              <div
                className={`rounded-xl border p-4 ${
                  verificationSummary.verdict === 'VERIFIED'
                    ? 'border-emerald-500/40 bg-emerald-950/30'
                    : verificationSummary.verdict === 'NEEDS_REVIEW'
                      ? 'border-amber-500/40 bg-amber-950/30'
                      : 'border-rose-500/40 bg-rose-950/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    {verificationSummary.verdict === 'VERIFIED' ? (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldAlert
                        className="h-4 w-4 text-amber-300"
                        aria-hidden="true"
                      />
                    )}
                    <span>Verdict: {verificationSummary.verdict}</span>
                  </div>
                  <Badge
                    variant={
                      verificationSummary.verdict === 'VERIFIED'
                        ? 'emerald'
                        : verificationSummary.verdict === 'NEEDS_REVIEW'
                          ? 'amber'
                          : 'rose'
                    }
                  >
                    {verificationSummary.confidenceScore}% Confidence
                  </Badge>
                </div>

                <ConfidenceMeter
                  className="mt-3"
                  label="Ownership Confidence"
                  value={verificationSummary.confidenceScore}
                />
                <p className="mt-3 text-xs leading-relaxed text-slate-200">
                  {verificationSummary.rationale}
                </p>
              </div>
            ) : null}
          </div>

          {/* Interactive Verification Questions */}
          {activeMatch.status === 'MATCHED' ||
          activeMatch.status === 'VERIFYING' ? (
            !session || session.evaluation ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-5">
                <p className="text-sm text-slate-200">
                  Launch the Verification Agent to generate 2–3 non-leading challenge questions from the found item&apos;s protected server-only clues.
                </p>
                {activeMatch.id === 'match-demo-earbuds' ? (
                  <p className="mt-2 rounded-lg border border-indigo-500/30 bg-indigo-950/40 p-2.5 text-xs text-indigo-200">
                    Guided Demo Hint: Describe the <strong>red dot sticker inside the lid</strong> and the <strong>diagonal scratch near the USB-C port</strong> (plus the <strong>medium-blue tip on the right earbud</strong>) to pass with high confidence.
                  </p>
                ) : null}
                <Button
                  className="mt-4"
                  onClick={() => void handleGenerateQuestions()}
                  disabled={starting}
                >
                  {starting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  )}
                  {starting
                    ? 'Generating Challenge Questions...'
                    : session?.evaluation
                      ? 'Retry Ownership Verification'
                      : 'Start Ownership Verification'}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmitAnswers} className="space-y-4">
                {session.questions.map((q, idx) => (
                  <div key={q.id} className="space-y-1.5">
                    <label
                      htmlFor={`ver-q-${q.id}`}
                      className="block text-sm font-medium text-slate-100"
                    >
                      Question {idx + 1}: {q.prompt}
                    </label>
                    <Textarea
                      id={`ver-q-${q.id}`}
                      value={answersById[q.id] ?? ''}
                      onChange={(e) =>
                        setAnswersById((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      placeholder={q.placeholder ?? 'Enter specific ownership details...'}
                    />
                  </div>
                ))}

                <Button type="submit" variant="emerald" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Evaluating Answers...
                    </>
                  ) : (
                    'Submit Ownership Proof'
                  )}
                </Button>
              </form>
            )
          ) : null}

          {/* Audit Trace */}
          <div className="border-t border-slate-800 pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-300">
              Audit Trail
            </h3>
            <AgentTraceTimeline steps={activeMatch.agentTrace} />
          </div>
        </section>

        {/* Right: Recovery Handoff Pass & QR */}
        <section
          aria-labelledby="recovery-pass-heading"
          className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-5"
        >
          <h2
            id="recovery-pass-heading"
            className="text-base font-semibold text-slate-100"
          >
            Step 2 · Recovery Handoff Pass
          </h2>

          {!handoff ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center">
              <QrCode
                className="mx-auto mb-3 h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-200">
                Handoff Pass Locked
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Pass ownership verification (&ge; 75% confidence) to unlock your one-time Recovery Code and QR Pass.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col items-center rounded-xl border border-emerald-500/40 bg-slate-950 p-5 text-center">
                <span className="text-xs font-medium uppercase tracking-wider text-emerald-300">
                  One-Time Recovery Code
                </span>
                <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-white">
                  {handoff.handoffCode}
                </p>

                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(handoff.qrSvg)}`}
                  alt={`Scannable QR pass for handoff code ${handoff.handoffCode}`}
                  className="mt-4 h-40 w-40 rounded-lg border border-slate-700 bg-white p-2"
                />
                <p className="mt-2 text-xs text-slate-300">
                  Present this QR code at the scheduled campus desk.
                </p>
              </div>

              {activeMatch.status === 'VERIFIED' ||
              activeMatch.status === 'HANDOFF_SCHEDULED' ? (
                <form onSubmit={handleSchedulePickup} className="space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pickup-desk-select"
                      className="block text-xs font-medium text-slate-200"
                    >
                      Safe Campus Pickup Desk
                    </label>
                    <Select value={pickupDesk} onValueChange={setPickupDesk}>
                      <SelectTrigger id="pickup-desk-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PICKUP_DESKS.map((desk) => (
                          <SelectItem key={desk} value={desk}>
                            {desk}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pickup-window-input"
                      className="block text-xs font-medium text-slate-200"
                    >
                      Preferred Pickup Window
                    </label>
                    <Input
                      id="pickup-window-input"
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full"
                    disabled={scheduling}
                  >
                    {scheduling
                      ? 'Saving Pickup Slot...'
                      : handoff.pickupDesk
                        ? 'Update Pickup Desk & Time'
                        : 'Schedule Safe Pickup'}
                  </Button>
                </form>
              ) : null}

              {handoff.pickupDesk ? (
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-200">
                  <div>
                    <span className="text-slate-300">Scheduled Desk: </span>
                    <strong className="text-white">{handoff.pickupDesk}</strong>
                  </div>
                  <div className="mt-1">
                    <span className="text-slate-300">Window: </span>
                    <strong className="text-white">{handoff.pickupTime}</strong>
                  </div>
                </div>
              ) : null}

              {activeMatch.status !== 'RECOVERED' ? (
                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <label
                    htmlFor="staff-steward-input"
                    className="block text-xs font-medium text-slate-200"
                  >
                    Desk Steward Confirming Handover
                  </label>
                  <Input
                    id="staff-steward-input"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                  />
                  <Button
                    variant="emerald"
                    className="w-full"
                    onClick={() => setConfirmOpen(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Confirm Item Handed Over
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-xs text-emerald-200">
                  <p className="font-semibold text-emerald-100">
                    Case Closed · Item Recovered
                  </p>
                  <p className="mt-1">
                    Verified by {handoff.verifiedByStaff} on{' '}
                    {handoff.recoveredAt
                      ? formatDateTime(handoff.recoveredAt)
                      : 'campus desk'}
                    .
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Item Handover"
        description={`Verify that handoff code ${handoff?.handoffCode ?? ''} was presented and close this recovery case permanently.`}
        confirmLabel="Confirm Item Handed Over"
        onConfirm={() => void handleConfirmHandover()}
        loading={completing}
        variant="emerald"
      />
    </div>
  );
}
