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

import {
  FirestoreRepository,
  parseServiceAccountFromEnv,
} from '@/server/repositories/firestoreAdapter';

describe('FirestoreRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    constructorArgs.length = 0;
    delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  });

  it('initializes Firestore with ignoreUndefinedProperties: true and optional Vercel service account credentials', () => {
    new FirestoreRepository('demo-project');
    expect(constructorArgs[0]).toEqual({
      projectId: 'demo-project',
      ignoreUndefinedProperties: true,
    });

    const rawCreds = JSON.stringify({
      client_email: 'svc@demo-project.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
      project_id: 'demo-project',
    });
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON = rawCreds;
    new FirestoreRepository('demo-project');
    expect(constructorArgs[1]).toEqual({
      projectId: 'demo-project',
      ignoreUndefinedProperties: true,
      credentials: {
        client_email: 'svc@demo-project.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n',
      },
    });

    const base64Creds = Buffer.from(rawCreds, 'utf8').toString('base64');
    expect(parseServiceAccountFromEnv(base64Creds)?.client_email).toBe(
      'svc@demo-project.iam.gserviceaccount.com',
    );
    expect(() => parseServiceAccountFromEnv('{bad-json')).toThrow();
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
