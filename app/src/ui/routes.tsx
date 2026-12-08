import { Navigate, type RouteObject } from 'react-router';
import { Layout } from './Layout';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'settings', element: <SettingsPage /> },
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
          ]
        : []),
      // Unknown paths go to the start page instead of the router's untranslated error page.
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];
