import { Navigate, type RouteObject } from 'react-router';
import { Layout } from './Layout';
import { EntryPage } from './entries/EntryPage';
import { NewEntryPage } from './entries/NewEntryPage';
import { HomePage } from './pages/HomePage';
import { LearnPage } from './session/LearnPage';
import { LicensesPage } from './pages/LicensesPage';
import { CategorySettingsPage } from './pages/CategorySettingsPage';
import { CardTypeSettingsPage } from './pages/CardTypeSettingsPage';
import { KeyboardSettingsPage } from './pages/KeyboardSettingsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SettingsPage } from './pages/SettingsPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'learn', element: <LearnPage /> },
      { path: 'entries/new', element: <NewEntryPage /> },
      { path: 'entries/:entryId', element: <EntryPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/categories', element: <CategorySettingsPage /> },
      { path: 'settings/keyboard', element: <KeyboardSettingsPage /> },
      { path: 'settings/card-types', element: <CardTypeSettingsPage /> },
      { path: 'settings/privacy', element: <PrivacyPage /> },
      { path: 'settings/licenses', element: <LicensesPage /> },
      // Development only: Vite drops this branch and the page from production builds.
      ...(import.meta.env.DEV
        ? [
            {
              path: 'dev/components',
              lazy: async () => {
                const { ComponentOverviewPage } = await import('./dev/ComponentOverviewPage');
                return { Component: ComponentOverviewPage };
              },
            },
            {
              path: 'dev/card',
              lazy: async () => {
                const { CardPreviewPage } = await import('./dev/CardPreviewPage');
                return { Component: CardPreviewPage };
              },
            },
          ]
        : []),
      // Unknown paths go to the start page instead of the router's untranslated error page.
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];
