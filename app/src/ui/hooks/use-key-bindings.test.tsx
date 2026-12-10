import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { DEFAULT_KEY_BINDINGS } from '../../domain/key-bindings';
import { ServicesProvider } from '../services-context';
import { createTestServices } from '../testing/services';
import { useKeyBindings } from './use-key-bindings';

function wrapperWith(services = createTestServices()) {
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>{children}</ServicesProvider>
  );
}

describe('useKeyBindings', () => {
  it('returns the defaults while nothing is saved', () => {
    const { result } = renderHook(useKeyBindings, { wrapper: wrapperWith() });

    expect(result.current).toEqual(DEFAULT_KEY_BINDINGS);
  });

  it('applies the saved changes and follows later changes', async () => {
    const services = createTestServices({ settingsRepository: createInMemorySettingsRepository() });
    await services.updateSettings({ keyBindings: { flip: 'g' } });

    const { result } = renderHook(useKeyBindings, { wrapper: wrapperWith(services) });
    await waitFor(() => {
      expect(result.current.flip).toBe('g');
    });

    await services.updateSettings({ keyBindings: { extra1: 'n' } });
    await waitFor(() => {
      expect(result.current).toEqual({ ...DEFAULT_KEY_BINDINGS, extra1: 'n' });
    });
  });
});
