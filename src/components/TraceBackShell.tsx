'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CommandCenterView } from '@/features/items/components/CommandCenterView';
import { ReportItemForm } from '@/features/items/components/ReportItemForm';
import { useTraceBackWorkspace } from '@/features/items/hooks/useTraceBackWorkspace';
import { MatchesDetectiveView } from '@/features/matching/components/MatchesDetectiveView';
import { NotificationsDrawer } from '@/features/notifications/components/NotificationsDrawer';
import { VerificationRecoveryWorkspace } from '@/features/verification/components/VerificationRecoveryWorkspace';

type WorkspaceTab = 'command' | 'report' | 'matches' | 'recovery';

export function TraceBackShell() {
  const {
    items,
    matches,
    notifications,
    health,
    loading,
    liveStatusMessage,
    submitNewItem,
    startVerification,
    submitVerification,
    scheduleRecovery,
    completeRecovery,
    markNotificationsRead,
  } = useTraceBackWorkspace();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('command');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('ALL');
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);

  function jumpToRecovery(matchId: string) {
    setActiveMatchId(matchId);
    setActiveTab('recovery');
  }

  function handleGuidedDemo() {
    const demoMatch =
      matches.find((m) => m.id === 'match-demo-earbuds') ?? matches[0];
    if (demoMatch) {
      jumpToRecovery(demoMatch.id);
    } else {
      setActiveTab('matches');
    }
  }

  const isGemini = health.aiMode === 'gemini';
  const storageLabel =
    health.storage === 'firestore' ? 'Storage: Firestore' : 'Storage: Memory';

  return (
    <Tabs
      value={activeTab}
      onValueChange={(val) => setActiveTab(val as WorkspaceTab)}
      className="flex min-h-screen flex-col bg-[#09090B] text-[#F4F4F5]"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#F4F4F5] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[#09090B]"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 h-14 border-b border-white/[0.08] bg-[#09090B]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Minimal Geometric Mark + Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('command')}
            className="flex items-center gap-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F4F5]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 text-[#F4F4F5]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="11" cy="11" r="3.5" />
              <path d="M13.8 13.8 17 17" strokeLinecap="round" />
            </svg>
            <span className="text-[15px] font-semibold tracking-tight text-[#F4F4F5]">
              TraceBack
            </span>
          </button>

          {/* Center: Single-row Navigation Tabs with 2px Bottom Indicator */}
          <nav aria-label="Primary navigation" className="hidden md:block">
            <TabsList>
              <TabsTrigger value="command">Overview</TabsTrigger>
              <TabsTrigger value="matches">
                <span>Matches</span>
                <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                  {matches.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="recovery">Recovery Desk</TabsTrigger>
            </TabsList>
          </nav>

          {/* Right: Engine Indicator, Notifications Bell, Primary CTA */}
          <div className="flex items-center gap-2.5">
            <div
              title={storageLabel}
              className="hidden items-center gap-2 rounded-md border border-white/[0.08] bg-[#111113] px-2.5 py-1 sm:inline-flex"
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                    isGemini ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isGemini ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                  }`}
                />
              </span>
              <span className="font-mono text-[11px] text-[#A1A1AA]">
                {isGemini ? 'Gemini' : 'Fallback'}
              </span>
            </div>

            <NotificationsDrawer
              notifications={notifications}
              onMarkAllRead={() => void markNotificationsRead()}
              onSelectMatch={jumpToRecovery}
            />

            <Button
              size="sm"
              onClick={() => setActiveTab('report')}
              aria-current={activeTab === 'report' ? 'page' : undefined}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Report Item</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Nav Bar (only visible < md) */}
      <div className="border-b border-white/[0.08] bg-[#09090B] px-4 md:hidden">
        <nav aria-label="Mobile navigation">
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="command" className="h-11">
              Overview
            </TabsTrigger>
            <TabsTrigger value="matches" className="h-11">
              <span>Matches</span>
              <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                {matches.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="recovery" className="h-11">
              Recovery Desk
            </TabsTrigger>
          </TabsList>
        </nav>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6"
      >
        <div className="sr-only" aria-live="polite">
          {liveStatusMessage}
        </div>

        {loading ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#111113] p-10 text-center font-mono text-xs text-[#8A8A93]">
            Loading archival ledger...
          </div>
        ) : (
          <>
            <TabsContent value="command">
              <CommandCenterView
                items={items}
                matches={matches}
                selectedZoneId={selectedZoneId}
                onSelectZone={setSelectedZoneId}
                onNavigateMatches={() => setActiveTab('matches')}
                onTryGuidedDemo={handleGuidedDemo}
              />
            </TabsContent>

            <TabsContent value="report">
              <ReportItemForm
                onSubmitItem={submitNewItem}
                onSuccessNavigate={() => setActiveTab('matches')}
              />
            </TabsContent>

            <TabsContent value="matches">
              <MatchesDetectiveView
                matches={matches}
                selectedZoneId={selectedZoneId}
                onStartVerification={jumpToRecovery}
              />
            </TabsContent>

            <TabsContent value="recovery">
              <VerificationRecoveryWorkspace
                matches={matches}
                activeMatchId={activeMatchId}
                onSelectMatch={setActiveMatchId}
                onStartVerification={startVerification}
                onSubmitVerification={submitVerification}
                onScheduleRecovery={scheduleRecovery}
                onCompleteRecovery={completeRecovery}
              />
            </TabsContent>
          </>
        )}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#09090B] py-5 text-xs text-[#8A8A93]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>TraceBack · Campus Lost &amp; Found Archive</span>
          <span className="font-mono text-[11px]">{storageLabel}</span>
        </div>
      </footer>
    </Tabs>
  );
}
