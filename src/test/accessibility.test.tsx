import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TraceBackShell } from '@/components/TraceBackShell';
import { ReportItemForm } from '@/features/items/components/ReportItemForm';
import { createSeedBundle } from '@/server/repositories/seedData';
import { toPublicItemDTO, toPublicMatchDTO } from '@/server/services/dtoMappers';

describe('WCAG 2.1 AA & UI Accessibility', () => {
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
        if (url.includes('/api/health')) {
          return new Response(
            JSON.stringify({
              status: 'ok',
              service: 'traceback',
              storage: 'memory',
              aiMode: 'fallback',
            }),
            { status: 200 },
          );
        }
        if (url.includes('/api/items')) {
          return new Response(JSON.stringify({ items: publicItems }), {
            status: 200,
          });
        }
        if (url.includes('/api/matches')) {
          return new Response(JSON.stringify({ matches: publicMatches }), {
            status: 200,
          });
        }
        if (url.includes('/api/notifications')) {
          return new Response(
            JSON.stringify({ notifications: bundle.notifications }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }),
    );
  });

  it('renders semantic landmarks, skip link, aria-live region, and alt text on all images', async () => {
    render(<TraceBackShell />);

    const skipLink = screen.getByText('Skip to main content');
    expect(skipLink).toHaveAttribute('href', '#main-content');

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Primary navigation' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Campus Lost & Found Command Center/i,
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
    expect(titleInput).toBeInTheDocument();
    expect(descInput).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', {
      name: /Submit Report & Run Matching Detective/i,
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
  });
});
