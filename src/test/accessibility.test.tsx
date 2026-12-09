import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TraceBackShell } from '@/components/TraceBackShell';
import { ReportItemForm } from '@/features/items/components/ReportItemForm';
import { MatchesDetectiveView } from '@/features/matching/components/MatchesDetectiveView';
import { NotificationsDrawer } from '@/features/notifications/components/NotificationsDrawer';
import { VerificationRecoveryWorkspace } from '@/features/verification/components/VerificationRecoveryWorkspace';
import { createSeedBundle } from '@/server/repositories/seedData';
import { toPublicItemDTO, toPublicMatchDTO } from '@/server/services/dtoMappers';

describe('WCAG 2.1 AA & UI Accessibility', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    const bundle = createSeedBundle();
    const itemMap = new Map(bundle.items.map((i) => [i.id, i]));
    const publicItems = bundle.items.map(toPublicItemDTO);
    const publicMatches = bundle.matches.map((m) =>
      toPublicMatchDTO(
        m,
        itemMap.get(m.lostItemId)!,
        itemMap.get(m.foundItemId)!,
      ),
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const headers = { 'content-type': 'application/json' };
        if (url.includes('/api/health')) {
          return new Response(
            JSON.stringify({
              status: 'ok',
              service: 'traceback',
              storage: 'memory',
              aiMode: 'fallback',
              aiStatus: 'fallback',
            }),
            { status: 200, headers },
          );
        }
        if (url.includes('/api/items')) {
          return new Response(JSON.stringify({ items: publicItems }), {
            status: 200,
            headers,
          });
        }
        if (url.includes('/api/matches')) {
          return new Response(JSON.stringify({ matches: publicMatches }), {
            status: 200,
            headers,
          });
        }
        if (url.includes('/api/notifications')) {
          return new Response(
            JSON.stringify({ notifications: bundle.notifications }),
            { status: 200, headers },
          );
        }
        if (url.includes('/api/verification')) {
          return new Response(JSON.stringify({ session: null }), {
            status: 200,
            headers,
          });
        }
        return new Response(JSON.stringify({}), { status: 200, headers });
      }),
    );
  });

  it('renders semantic landmarks, single tablist without duplicate tabs, skip link, aria-live region, and alt text', async () => {
    render(<TraceBackShell />);

    const skipLink = screen.getByText('Skip to main content');
    expect(skipLink).toHaveAttribute('href', '#main-content');

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Primary navigation' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('tablist')).toHaveLength(1);
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Campus Lost & Found/i,
        }),
      ).toBeInTheDocument();
    });

    const images = screen.getAllByRole('img');
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) {
      if (img.tagName.toLowerCase() === 'img') {
        expect(img).toHaveAttribute('alt');
        expect(img.getAttribute('alt')?.trim().length).toBeGreaterThan(0);
      } else {
        expect(img).toHaveAttribute('aria-label');
      }
    }

    const liveRegions = document.querySelectorAll('[aria-live="polite"]');
    expect(liveRegions.length).toBeGreaterThanOrEqual(1);
  });

  it('associates labels, aria-invalid, and aria-describedby on ReportItemForm validation errors', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReportItemForm onSubmitItem={onSubmit} onSuccessNavigate={() => {}} />,
    );

    const titleInput = screen.getByLabelText('Item Title');
    const descInput = screen.getByLabelText('Description');
    const occurredInput = screen.getByLabelText('When Last Seen');
    expect(titleInput).toBeInTheDocument();
    expect(descInput).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Entry Type/i })).toBeInTheDocument();

    // Clearing the date input must trigger Zod validation, not throw RangeError
    await user.clear(occurredInput);

    const submitBtn = screen.getByRole('button', {
      name: /Submit Report/i,
    });
    await user.click(submitBtn);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      /review the highlighted fields/i,
    );
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(titleInput).toHaveAttribute('aria-describedby', 'item-title-error');
    expect(descInput).toHaveAttribute('aria-invalid', 'true');
    expect(descInput).toHaveAttribute(
      'aria-describedby',
      'item-description-error',
    );
    expect(occurredInput).toHaveAttribute('aria-invalid', 'true');
    expect(occurredInput).toHaveAttribute(
      'aria-describedby',
      'item-occurred-error',
    );
  });

  it('maintains valid heading hierarchy, labels, and no secret hints across Matches, Recovery Desk, and Notifications Drawer', async () => {
    const user = userEvent.setup();
    const bundle = createSeedBundle();
    const itemMap = new Map(bundle.items.map((i) => [i.id, i]));
    const publicMatches = bundle.matches.map((m) =>
      toPublicMatchDTO(
        m,
        itemMap.get(m.lostItemId)!,
        itemMap.get(m.foundItemId)!,
      ),
    );

    // 1. MatchesDetectiveView heading hierarchy (h1 -> h2 case -> h3 item titles)
    const { unmount } = render(
      <MatchesDetectiveView
        matches={publicMatches}
        selectedZoneId="ALL"
        onStartVerification={() => {}}
      />,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Matches' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'CASE-01' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 3 }).length,
    ).toBeGreaterThanOrEqual(2);
    unmount();

    // 2. VerificationRecoveryWorkspace: zero secret demo hint & accessible handoff input
    const verifiedMatch = {
      ...publicMatches[0]!,
      status: 'VERIFIED' as const,
      recoveryHandoff: { hasHandoffPass: true },
    };
    const { unmount: unmountRecovery } = render(
      <VerificationRecoveryWorkspace
        matches={[verifiedMatch]}
        activeMatchId={verifiedMatch.id}
        onSelectMatch={() => {}}
        onStartVerification={vi.fn()}
        onSubmitVerification={vi.fn()}
        onScheduleRecovery={vi.fn()}
        onCompleteRecovery={vi.fn()}
      />,
    );
    expect(screen.queryByText(/DEMO HINT/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Recovery Desk' })).toBeInTheDocument();
    const handoffInput = screen.getByLabelText('Claimant Handoff Code');
    await user.click(screen.getByRole('button', { name: /Confirm Recovery/i }));
    expect(handoffInput).toHaveAttribute('aria-invalid', 'true');
    expect(handoffInput).toHaveAttribute('aria-describedby', 'handoff-code-error');
    unmountRecovery();

    // 3. NotificationsDrawer opens with accessible dialog & human-readable role labels
    render(
      <NotificationsDrawer
        notifications={bundle.notifications}
        onMarkAllRead={vi.fn()}
        onSelectMatch={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Notifications/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Owner & Finder')).toBeInTheDocument();
  });
});
