import { describe, expect, it, vi } from 'vitest';
import { createRecoverableLoader } from './detailModalLoaders';

describe('createRecoverableLoader', () => {
  it('caches a resolved import across subsequent loads', async () => {
    const importer = vi.fn().mockResolvedValue({ default: 'ModalComponent' });
    const loader = createRecoverableLoader(importer);

    const [first, second] = await Promise.all([loader.load(), loader.load()]);
    expect(first).toEqual({ default: 'ModalComponent' });
    expect(second).toBe(first);
    expect(importer).toHaveBeenCalledTimes(1);
  });

  it('clears the cached promise after a rejection so retries can recover', async () => {
    const importer = vi
      .fn()
      .mockRejectedValueOnce(new Error('chunk load failed'))
      .mockResolvedValueOnce({ default: 'RecoveredModal' });
    const loader = createRecoverableLoader(importer);

    await expect(loader.load()).rejects.toThrow('chunk load failed');
    const recovered = await loader.load();
    expect(recovered).toEqual({ default: 'RecoveredModal' });
    expect(importer).toHaveBeenCalledTimes(2);
  });

  it('preload swallows transient rejections cleanly and allows recovery on subsequent load', async () => {
    const importer = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ default: 'LoadedAfterPreloadError' });
    const loader = createRecoverableLoader(importer);

    await expect(loader.preload()).resolves.toBeUndefined();
    const loaded = await loader.load();
    expect(loaded).toEqual({ default: 'LoadedAfterPreloadError' });
    expect(importer).toHaveBeenCalledTimes(2);
  });
});
