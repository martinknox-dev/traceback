import { beforeEach, describe, expect, it, vi } from 'vitest';

const constructorArgs: Array<Record<string, unknown>> = [];
const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn();
const mockLimitGet = vi.fn();
const mockOrderByGet = vi.fn();
const mockRunTransaction = vi.fn();
const mockDocSet = vi.fn();
const mockDocGet = vi.fn();

vi.mock('@google-cloud/firestore', () => ({
  Firestore: vi.fn((opts: Record<string, unknown>) => {
    constructorArgs.push(opts);
    return {
      collection: vi.fn(() => ({
        limit: vi.fn(() => ({ get: mockLimitGet })),
        orderBy: vi.fn(() => ({
          get: mockOrderByGet,
          limit: vi.fn(() => ({ get: mockOrderByGet })),
        })),
        where: vi.fn(() => ({ get: mockOrderByGet })),
        doc: vi.fn((id: string) => ({
          id,
          set: mockDocSet,
          get: mockDocGet,
        })),
      })),
      batch: vi.fn(() => ({
        set: mockBatchSet,
        update: vi.fn(),
        commit: mockBatchCommit,
      })),
      runTransaction: mockRunTransaction,
    };
  }),
}));

import { FirestoreRepository } from '@/server/repositories/firestoreAdapter';

describe('FirestoreRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    constructorArgs.length = 0;
  });

  it('initializes Firestore with ignoreUndefinedProperties: true', () => {
    new FirestoreRepository('demo-project');
    expect(constructorArgs[0]).toEqual({
      projectId: 'demo-project',
      ignoreUndefinedProperties: true,
    });
  });

  it('retries ensureSeeded() on subsequent call after a transient failure', async () => {
    const repo = new FirestoreRepository('demo-project');

    mockLimitGet.mockRejectedValueOnce(new Error('Transient network hiccup'));
    mockOrderByGet.mockResolvedValueOnce({ docs: [] });

    await repo.listItems();
    expect(mockBatchCommit).not.toHaveBeenCalled();

    // Next call must retry seeding instead of staying poisoned
    mockLimitGet.mockResolvedValueOnce({ empty: true });
    mockBatchCommit.mockResolvedValueOnce(undefined);
    mockOrderByGet.mockResolvedValueOnce({ docs: [] });

    await repo.listItems();
    expect(mockBatchSet).toHaveBeenCalled();
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('executes match updates inside db.runTransaction and supports ping()', async () => {
    const repo = new FirestoreRepository('demo-project');
    mockLimitGet.mockResolvedValueOnce({ empty: false });
    mockRunTransaction.mockImplementationOnce(
      async (cb: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          get: vi.fn().mockResolvedValueOnce({
            exists: true,
            data: () => ({ id: 'm1', status: 'MATCHED' }),
          }),
          set: vi.fn(),
        };
        return cb(tx);
      },
    );

    const status = await repo.runMatchTransaction('m1', async (current) => {
      return {
        matchToSave: current ? { ...current, status: 'VERIFYING' } as never : undefined,
        result: current?.status,
      };
    });
    expect(status).toBe('MATCHED');
    expect(mockRunTransaction).toHaveBeenCalledTimes(1);

    mockLimitGet.mockResolvedValueOnce({ empty: false });
    expect(await repo.ping()).toBe(true);

    mockLimitGet.mockRejectedValueOnce(new Error('Unavailable'));
    expect(await repo.ping()).toBe(false);
  });
});
