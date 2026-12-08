import { render, type RenderResult } from '@testing-library/react';
import type { i18n } from 'i18next';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { UiLanguage } from '../../domain/ui-language';
import { createI18n } from '../i18n/i18n';
import { routes } from '../routes';
import { ServicesProvider, type AppServices } from '../services-context';
import { createTestServices } from './services';

export interface RenderAppOptions {
  path?: string;
  language?: UiLanguage;
  i18n?: i18n;
  services?: AppServices;
  /** Wraps the router inside the providers, e.g. with LanguageSync. */
  wrap?: (app: ReactNode) => ReactNode;
}

/**
 * Renders the app routes like main.tsx, but with a memory router, a fresh i18n instance and
 * in-memory services.
 */
export function renderApp({
  path = '/',
  language = 'en',
  i18n = createI18n(language),
  services = createTestServices(),
  wrap = (app) => app,
}: RenderAppOptions = {}): RenderResult {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <ServicesProvider services={services}>
      <I18nextProvider i18n={i18n}>{wrap(<RouterProvider router={router} />)}</I18nextProvider>
    </ServicesProvider>,
  );
}
