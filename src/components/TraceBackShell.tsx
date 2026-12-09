'use client';

import { useState } from 'react';
import {
  Compass,
  Cpu,
  Database,
  FilePlus2,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-400/40 bg-indigo-600/20 text-indigo-300">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                <circle cx="11" cy="11" r="2.2" fill="currentColor" />
              </svg>
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-white">
                TraceBack
              </span>
              <span className="ml-2 hidden text-xs text-slate-300 sm:inline">
                Campus Lost &amp; Found Detective
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={health.aiMode === 'gemini' ? 'emerald' : 'indigo'}
              title="Live AI engine mode"
            >
              <Cpu className="h-3 w-3" aria-hidden="true" />
              {health.aiMode === 'gemini' ? 'Gemini Live' : 'Demo Fallback'}
            </Badge>

            <Badge variant="default" title="Active persistence layer">
              <Database className="h-3 w-3" aria-hidden="true" />
              {health.storage === 'firestore' ? 'Firestore' : 'Memory Store'}
            </Badge>

            <NotificationsDrawer
              notifications={notifications}
              onMarkAllRead={() => void markNotificationsRead()}
              onSelectMatch={jumpToRecovery}
            />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6"
      >
        <div className="sr-only" aria-live="polite">
          {liveStatusMessage}
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as WorkspaceTab)}
        >
          <nav aria-label="Primary navigation">
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="command">
                <Compass className="h-4 w-4" aria-hidden="true" />
                Command Center
              </TabsTrigger>
              <TabsTrigger value="report">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Report Item
              </TabsTrigger>
              <TabsTrigger value="matches">
                <SearchCheck className="h-4 w-4" aria-hidden="true" />
                Matches &amp; Detective ({matches.length})
              </TabsTrigger>
              <TabsTrigger value="recovery">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Recovery Desk
              </TabsTrigger>
            </TabsList>
          </nav>

          {loading ? (
            <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-300">
              Loading campus lost &amp; found ledger...
            </div>
          ) : (
            <>
              <TabsContent value="command">
                <CommandCenterView
                  items={items}
                  matches={matches}
                  selectedZoneId={selectedZoneId}
                  onSelectZone={setSelectedZoneId}
                  onNavigateReport={() => setActiveTab('report')}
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
        </Tabs>
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-950 py-4 text-xs text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            TraceBack · 4-Agent Autonomous Campus Recovery Pipeline
          </span>
          <span>
            Anti-fraud clue isolation active · Server DTO enforcement enabled
          </span>
        </div>
      </footer>
    </div>
  );
}
