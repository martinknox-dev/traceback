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
import type { IssuedRecoveryPass, PublicMatchDTO } from '@/features/matching/schemas';
import type {
  PublicVerificationSessionDTO,
  SubmitVerificationAnswer,
  VerificationQuestion,
} from '@/features/verification/schemas';
import { apiRequest } from '@/lib/apiClient';
import { PICKUP_DESKS } from '@/lib/campusZones';
import { formatDateTime } from '@/lib/dateUtils';
import { formatVerdictLabel, getErrorMessage } from '@/lib/utils';

interface VerificationRecoveryWorkspaceProps {
  matches: PublicMatchDTO[];
  activeMatchId: string | null;
  onSelectMatch: (matchId: string) => void;
  onStartVerification: (matchId: string) => Promise<PublicVerificationSessionDTO>;
  onSubmitVerification: (
    sessionId: string,
    answers: SubmitVerificationAnswer[],
  ) => Promise<{
    session: PublicVerificationSessionDTO;
    match: PublicMatchDTO;
    issuedPass?: IssuedRecoveryPass;
  }>;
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
  const [issuedPassesByMatch, setIssuedPassesByMatch] = useState<
    Record<string, IssuedRecoveryPass>
  >({});
  const [answersById, setAnswersById] = useState<Record<string, string>>({});
  const [answerErrors, setAnswerErrors] = useState<Record<string, string>>({});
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
  const [handoffCodeInput, setHandoffCodeInput] = useState<string>('');
  const [handoffCodeError, setHandoffCodeError] = useState<string | null>(null);

  const currentMatchId = activeMatch?.id;
  const currentMatchStatus = activeMatch?.status;
  const currentLostItemId = activeMatch?.lostItemId;
  const currentFoundItemId = activeMatch?.foundItemId;
  const currentAiEngine = activeMatch?.aiEngine ?? 'fallback';

  useEffect(() => {
    setSession((prev) => (prev?.matchId === currentMatchId ? prev : null));
    setAnswerErrors({});
    setErrorMsg(null);
    setHandoffCodeInput('');
    setHandoffCodeError(null);

    if (!currentMatchId || currentMatchStatus !== 'VERIFYING') return;

    const controller = new AbortController();
    void (async () => {
      try {
        const res = await apiRequest<{
          session: {
            sessionId: string;
            matchId: string;
            questions: VerificationQuestion[];
            status: string;
            createdAt: string;
          } | null;
        }>(`/api/verification?matchId=${encodeURIComponent(currentMatchId)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (controller.signal.aborted || !res.session) return;
        const active = res.session;
        setSession((prev) => {
          if (prev && prev.id === active.sessionId) return prev;
          return {
            id: active.sessionId,
            matchId: active.matchId,
            foundItemId: currentFoundItemId ?? '',
            lostItemId: currentLostItemId ?? '',
            claimantLabel: 'Campus Claimant',
            questions: active.questions,
            aiEngine: currentAiEngine,
            createdAt: active.createdAt,
            updatedAt: active.createdAt,
          };
        });
        setAnswersById((prev) => {
          const next = { ...prev };
          for (const q of active.questions) {
            if (next[q.id] === undefined) next[q.id] = '';
          }
          return next;
        });
      } catch {
        // Non-blocking: user can start a fresh verification session if resume fails
      }
    })();

    return () => controller.abort();
  }, [
    currentMatchId,
    currentMatchStatus,
    currentFoundItemId,
    currentLostItemId,
    currentAiEngine,
  ]);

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

    const nextAnswerErrors: Record<string, string> = {};
    for (const a of payload) {
      if (a.answer.length === 0) {
        nextAnswerErrors[a.questionId] =
          'Please provide an answer for this verification question.';
      }
    }

    if (Object.keys(nextAnswerErrors).length > 0) {
      setAnswerErrors(nextAnswerErrors);
      setErrorMsg('Please answer all ownership verification questions.');
      return;
    }

    setAnswerErrors({});

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await onSubmitVerification(session.id, payload);
      setSession(result.session);
      if (result.issuedPass && activeMatch) {
        const pass = result.issuedPass;
        setIssuedPassesByMatch((prev) => ({
          ...prev,
          [activeMatch.id]: pass,
        }));
      }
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

  function handleRequestHandover() {
    const trimmed = handoffCodeInput.trim();
    if (trimmed.length < 4) {
      setHandoffCodeError(
        'Enter the claimant handoff code (e.g. TB-1234-AB) before confirming.',
      );
      return;
    }
    setHandoffCodeError(null);
    setConfirmOpen(true);
  }

  async function handleConfirmHandover() {
    if (!activeMatch?.recoveryHandoff) return;
    const trimmed = handoffCodeInput.trim();
    if (trimmed.length < 4) {
      setHandoffCodeError(
        'Enter the claimant handoff code (e.g. TB-1234-AB) before confirming.',
      );
      setConfirmOpen(false);
      return;
    }
    setCompleting(true);
    try {
      await onCompleteRecovery(
        activeMatch.id,
        trimmed,
        staffName.trim() || 'Campus Security Steward',
      );
      setConfirmOpen(false);
      setHandoffCodeInput('');
      setHandoffCodeError(null);
      setIssuedPassesByMatch((prev) => {
        const next = { ...prev };
        delete next[activeMatch.id];
        return next;
      });
    } catch (error) {
      const msg = getErrorMessage(error);
      setHandoffCodeError(msg);
      setConfirmOpen(false);
      toast.error(msg);
    } finally {
      setCompleting(false);
    }
  }

  const handoff = activeMatch.recoveryHandoff;
  const issuedPass = issuedPassesByMatch[activeMatch.id] ?? null;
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
                    <span>
                      Verdict: {formatVerdictLabel(verificationSummary.verdict)}
                    </span>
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
                      onChange={(e) => {
                        setAnswersById((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }));
                        if (answerErrors[q.id]) {
                          setAnswerErrors((prev) => {
                            const next = { ...prev };
                            delete next[q.id];
                            return next;
                          });
                        }
                      }}
                      placeholder={q.placeholder ?? 'Enter specific ownership details...'}
                      aria-invalid={Boolean(answerErrors[q.id])}
                      aria-describedby={
                        answerErrors[q.id] ? `ver-q-${q.id}-error` : undefined
                      }
                    />
                    {answerErrors[q.id] ? (
                      <p
                        id={`ver-q-${q.id}-error`}
                        className="text-xs text-[#F87171]"
                      >
                        {answerErrors[q.id]}
                      </p>
                    ) : null}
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
                {/* Ticket Upper Stub: One-time Code + QR or Sealed Pass Notice */}
                {issuedPass ? (
                  <div className="flex flex-col items-center px-6 py-6 text-center">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#34D399]">
                      One-Time Verified Claim Pass
                    </span>
                    <p className="mt-1.5 font-mono text-2xl font-medium tracking-[0.12em] text-[#F4F4F5]">
                      {issuedPass.handoffCode}
                    </p>
                    <div className="mt-4 rounded-lg border border-white/[0.12] bg-[#F4F4F5] p-2.5">
                      <img
                        src={`data:image/svg+xml;utf8,${encodeURIComponent(issuedPass.qrSvg)}`}
                        alt={`Scannable QR pass for handoff code ${issuedPass.handoffCode}`}
                        className="h-36 w-36"
                      />
                    </div>
                    <p className="mt-3 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#F59E0B]">
                      Save or screenshot this one-time handoff code now. For anti-fraud security, it is stored as a cryptographic hash and cannot be retrieved again after closing.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center px-6 py-6 text-center">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#34D399]">
                      Claim Pass Active (Sealed)
                    </span>
                    <p className="mt-2 text-xs text-[#A1A1AA]">
                      A one-time handoff code was issued directly to the verified claimant and is protected on the server as a SHA-256 hash. Enter the claimant&apos;s presented code below at pickup.
                    </p>
                  </div>
                )}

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
                    <div className="space-y-3 border-t border-white/[0.08] pt-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="handoff-code-input"
                          className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]"
                        >
                          Claimant Handoff Code
                        </label>
                        <Input
                          id="handoff-code-input"
                          value={handoffCodeInput}
                          onChange={(e) => {
                            setHandoffCodeInput(e.target.value);
                            if (handoffCodeError) setHandoffCodeError(null);
                          }}
                          placeholder="e.g. TB-4821-XK"
                          aria-invalid={Boolean(handoffCodeError)}
                          aria-describedby={
                            handoffCodeError ? 'handoff-code-error' : undefined
                          }
                        />
                        {handoffCodeError ? (
                          <p
                            id="handoff-code-error"
                            role="alert"
                            className="text-xs text-[#F87171]"
                          >
                            {handoffCodeError}
                          </p>
                        ) : null}
                      </div>

                      <div className="space-y-1.5">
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
                      </div>

                      <Button
                        className="w-full"
                        onClick={handleRequestHandover}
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
        description={`Verify claimant handoff code ${handoffCodeInput.trim().toUpperCase()} at the desk and close this recovery case.`}
        confirmLabel="Confirm Recovery"
        onConfirm={() => void handleConfirmHandover()}
        loading={completing}
        variant="default"
      />
    </div>
  );
}
