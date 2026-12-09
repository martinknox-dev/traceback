'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, QrCode, ShieldAlert, ShieldCheck } from 'lucide-react';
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
          kicker="Verification & Pickup"
          title="Recovery Desk"
          description="Confirm private ownership clues before issuing a claim pass and scheduling desk pickup."
          className="border-b border-white/[0.08]"
        />
        <EmptyState
          icon={ShieldCheck}
          title="No matches ready for verification"
          description="Submit a Lost or Found report first to generate match candidates."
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
        kicker="Verification & Pickup"
        title="Recovery Desk"
        description="Confirm private ownership clues before issuing a claim pass and scheduling desk pickup."
        className="border-b border-white/[0.08]"
      />

      {/* Active Case Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111113] p-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <label
            htmlFor="active-match-select"
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]"
          >
            Active Case
          </label>
          <div className="min-w-[260px] max-w-md flex-1">
            <Select value={activeMatch.id} onValueChange={onSelectMatch}>
              <SelectTrigger id="active-match-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {matches.map((m, idx) => (
                  <SelectItem key={m.id} value={m.id}>
                    CASE-{String(idx + 1).padStart(2, '0')} · {m.lostItem.title} ({m.overallScore}%)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <StatusBadge status={activeMatch.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Ownership Verification Panel */}
        <section
          aria-labelledby="verification-gate-heading"
          className="space-y-5 rounded-xl border border-white/[0.08] bg-[#111113] p-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
                Step 01 · Ownership Check
              </p>
              <h2
                id="verification-gate-heading"
                className="mt-1 text-base font-semibold tracking-[-0.015em] text-[#F4F4F5]"
              >
                {activeMatch.foundItem.title}
              </h2>
            </div>
            <CampusZoneBadge zoneId={activeMatch.foundItem.zoneId} />
          </div>

          <FormErrorAlert message={errorMsg} />

          {/* Live Verdict Reveal */}
          <div aria-live="polite">
            {verificationSummary ? (
              <div className="rounded-xl border border-white/[0.10] bg-[#141417] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F4F4F5]">
                    {verificationSummary.verdict === 'VERIFIED' ? (
                      <CheckCircle2
                        className="h-4 w-4 text-[#34D399]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldAlert
                        className="h-4 w-4 text-[#F59E0B]"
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
                    {verificationSummary.confidenceScore}% CONFIDENCE
                  </Badge>
                </div>

                <ConfidenceMeter
                  className="mt-3"
                  label="Ownership Match"
                  value={verificationSummary.confidenceScore}
                />
                <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
                  {verificationSummary.rationale}
                </p>
              </div>
            ) : null}
          </div>

          {activeMatch.status === 'MATCHED' ||
          activeMatch.status === 'VERIFYING' ? (
            !session || session.evaluation ? (
              <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#141417] p-5">
                <p className="text-sm text-[#A1A1AA]">
                  Generate non-leading challenge questions derived from the found item&apos;s private desk notes.
                </p>
                {activeMatch.id === 'match-demo-earbuds' ? (
                  <p className="rounded-lg border border-white/[0.08] bg-[#18181B] p-3 text-xs text-[#A1A1AA]">
                    <span className="font-mono text-[#F4F4F5]">DEMO HINT:</span>{' '}
                    Mention the <strong className="text-[#F4F4F5]">red dot sticker inside the lid</strong>,{' '}
                    <strong className="text-[#F4F4F5]">diagonal scratch near the USB-C port</strong>, and{' '}
                    <strong className="text-[#F4F4F5]">medium-blue tip on the right earbud</strong>.
                  </p>
                ) : null}
                <Button
                  onClick={() => void handleGenerateQuestions()}
                  disabled={starting}
                >
                  {starting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  )}
                  {starting
                    ? 'Generating Questions...'
                    : session?.evaluation
                      ? 'Retry Ownership Check'
                      : 'Start Ownership Check'}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmitAnswers} className="space-y-4">
                {session.questions.map((q, idx) => (
                  <div key={q.id} className="space-y-1.5">
                    <label
                      htmlFor={`ver-q-${q.id}`}
                      className="flex items-baseline gap-2 text-sm font-medium text-[#F4F4F5]"
                    >
                      <span className="font-mono text-xs text-[#8A8A93]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{q.prompt}</span>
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

                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Evaluating Proof...
                    </>
                  ) : (
                    'Submit Ownership Proof'
                  )}
                </Button>
              </form>
            )
          ) : null}

          <div className="border-t border-white/[0.08] pt-4">
            <h3 className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
              Execution Log
            </h3>
            <AgentTraceTimeline steps={activeMatch.agentTrace} />
          </div>
        </section>

        {/* Right: Physical Claim Ticket / Handoff Pass */}
        <section
          aria-labelledby="recovery-pass-heading"
          className="space-y-4 lg:col-span-5"
        >
          <div className="overflow-hidden rounded-xl border border-white/[0.12] bg-[#111113]">
            <div className="border-b border-white/[0.08] px-5 py-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]">
                Step 02 · Claim Ticket
              </p>
              <h2
                id="recovery-pass-heading"
                className="mt-1 text-base font-semibold tracking-[-0.015em] text-[#F4F4F5]"
              >
                Recovery Handoff Pass
              </h2>
            </div>

            {!handoff ? (
              <div className="p-8 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#141417] text-[#8A8A93]">
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-[#F4F4F5]">
                  Claim Pass Locked
                </p>
                <p className="mt-1 text-xs text-[#8A8A93]">
                  Complete ownership verification (&ge; 75% confidence) to issue a one-time handoff code and QR ticket.
                </p>
              </div>
            ) : (
              <div>
                {/* Ticket Upper Stub: Code + QR */}
                <div className="flex flex-col items-center px-6 py-6 text-center">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#34D399]">
                    Verified Claim Pass
                  </span>
                  <p className="mt-1.5 font-mono text-2xl font-medium tracking-[0.12em] text-[#F4F4F5]">
                    {handoff.handoffCode}
                  </p>
                  <div className="mt-4 rounded-lg border border-white/[0.12] bg-[#F4F4F5] p-2.5">
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(handoff.qrSvg)}`}
                      alt={`Scannable QR pass for handoff code ${handoff.handoffCode}`}
                      className="h-36 w-36"
                    />
                  </div>
                </div>

                {/* Perforated Ticket Divider with Notches */}
                <div className="relative flex items-center">
                  <span
                    className="-ml-2.5 h-5 w-5 rounded-full border border-white/[0.12] bg-[#09090B]"
                    aria-hidden="true"
                  />
                  <div className="flex-1 border-t border-dashed border-white/[0.16]" />
                  <span
                    className="-mr-2.5 h-5 w-5 rounded-full border border-white/[0.12] bg-[#09090B]"
                    aria-hidden="true"
                  />
                </div>

                {/* Ticket Lower Stub: Desk Schedule & Closure */}
                <div className="space-y-4 px-5 py-5">
                  {activeMatch.status === 'VERIFIED' ||
                  activeMatch.status === 'HANDOFF_SCHEDULED' ? (
                    <form onSubmit={handleSchedulePickup} className="space-y-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="pickup-desk-select"
                          className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]"
                        >
                          Pickup Desk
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
                          className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]"
                        >
                          Pickup Window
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
                          ? 'Saving Schedule...'
                          : handoff.pickupDesk
                            ? 'Update Pickup Desk & Window'
                            : 'Schedule Pickup'}
                      </Button>
                    </form>
                  ) : null}

                  {handoff.pickupDesk ? (
                    <div className="space-y-1 rounded-lg border border-white/[0.08] bg-[#141417] p-3 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#8A8A93]">Desk</span>
                        <span className="text-right font-medium text-[#F4F4F5]">
                          {handoff.pickupDesk}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#8A8A93]">Window</span>
                        <span className="font-mono text-[#F4F4F5]">
                          {handoff.pickupTime}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {activeMatch.status !== 'RECOVERED' ? (
                    <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                      <label
                        htmlFor="staff-steward-input"
                        className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]"
                      >
                        Receiving Staff Name
                      </label>
                      <Input
                        id="staff-steward-input"
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                      />
                      <Button
                        className="w-full"
                        onClick={() => setConfirmOpen(true)}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Confirm Recovery
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#34D399]/30 bg-[#34D399]/10 p-3.5 text-xs">
                      <p className="font-medium text-[#34D399]">
                        Recovered · Case Closed
                      </p>
                      <p className="mt-1 text-[#A1A1AA]">
                        Signed off by {handoff.verifiedByStaff} on{' '}
                        {handoff.recoveredAt
                          ? formatDateTime(handoff.recoveredAt)
                          : 'campus desk'}
                        .
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Item Recovery"
        description={`Confirm that claim pass ${handoff?.handoffCode ?? ''} was verified at the desk and close this case.`}
        confirmLabel="Confirm Recovery"
        onConfirm={() => void handleConfirmHandover()}
        loading={completing}
        variant="default"
      />
    </div>
  );
}
