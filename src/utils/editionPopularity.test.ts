import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpcMock = vi.fn();

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}));

describe('recordEditionInteraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    rpcMock.mockResolvedValue({ data: { recorded: true }, error: null });
  });

  it('skips RPC calls for anonymous (signed-out) visitors', async () => {
    const { recordEditionInteraction } = await import('./editionPopularity');
    recordEditionInteraction('ed-anon-1');
    recordEditionInteraction('ed-anon-1', false);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('calls record_edition_interaction once per session for signed-in users', async () => {
    const { recordEditionInteraction } = await import('./editionPopularity');
    recordEditionInteraction('ed-auth-1', true);
    recordEditionInteraction('ed-auth-1', true);
    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith('record_edition_interaction', {
      p_edition_id: 'ed-auth-1',
    });
  });
});
