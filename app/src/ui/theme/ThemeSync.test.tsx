import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Observer } from '../../application/ports/observer';
import { DEFAULT_SETTINGS_VALUES, type SettingsValues } from '../../domain/settings';
import { ServicesProvider, type AppServices } from '../services-context';
import { createTestServices } from '../testing/services';
import { ThemeSync } from './ThemeSync';

function servicesEmitting(emit: (observer: Observer<SettingsValues>) => void): AppServices {
  return {
    ...createTestServices(),
    watchSettings: (observer) => {
      queueMicrotask(() => {
        emit(observer);
      });
      return () => undefined;
    },
    updateSettings: () => Promise.resolve(DEFAULT_SETTINGS_VALUES),
  };
}

function renderSync(services: AppServices) {
  return render(
    <ServicesProvider services={services}>
      <ThemeSync />
    </ServicesProvider>,
  );
}

describe('ThemeSync', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  it.each(['light', 'dark'] as const)('sets data-theme for the %s setting', async (theme) => {
    renderSync(
      servicesEmitting((observer) => {
        observer.next({ ...DEFAULT_SETTINGS_VALUES, theme });
      }),
    );

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-theme', theme);
    });
  });

  it('removes data-theme for the system setting, so CSS follows the system', async () => {
    document.documentElement.dataset['theme'] = 'dark';
    renderSync(
      servicesEmitting((observer) => {
        observer.next({ ...DEFAULT_SETTINGS_VALUES, theme: 'system' });
      }),
    );

    await waitFor(() => {
      expect(document.documentElement).not.toHaveAttribute('data-theme');
    });
  });

  it('follows later changes', async () => {
    renderSync(
      servicesEmitting((observer) => {
        observer.next({ ...DEFAULT_SETTINGS_VALUES, theme: 'dark' });
        observer.next({ ...DEFAULT_SETTINGS_VALUES, theme: 'light' });
      }),
    );

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    });
  });

  it('leaves the theme alone while settings cannot be read', async () => {
    let failed = false;
    renderSync(
      servicesEmitting((observer) => {
        observer.error(new Error('blocked'));
        failed = true;
      }),
    );

    await waitFor(() => {
      expect(failed).toBe(true);
    });
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });
});
