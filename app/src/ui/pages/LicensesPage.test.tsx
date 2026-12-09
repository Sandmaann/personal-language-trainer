import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CODE_CREDITS, FONT_CREDITS, SOURCE_CODE_URL } from '../licenses/credits';
import { renderApp } from '../testing/render';

describe('LicensesPage', () => {
  it('shows the AGPL notice with links to the source code and the licence text', async () => {
    renderApp({ path: '/settings/licenses' });

    const app = await screen.findByRole('region', { name: 'This app' });
    expect(app).toHaveTextContent('GNU Affero General Public License, version 3');
    expect(within(app).getByRole('link', { name: 'Source code' })).toHaveAttribute(
      'href',
      SOURCE_CODE_URL,
    );
    expect(within(app).getByRole('link', { name: 'Licence text (GNU AGPL v3)' })).toHaveAttribute(
      'href',
      '/licenses/AGPL-3.0.txt',
    );
  });

  it('opens the source code without passing on where the learner came from', async () => {
    renderApp({ path: '/settings/licenses' });

    const link = await screen.findByRole('link', { name: 'Source code' });
    expect(link).toHaveAttribute('rel', 'noreferrer');
  });

  it('credits every bundled font with its licence', async () => {
    renderApp({ path: '/settings/licenses' });

    const fonts = await screen.findByRole('region', { name: 'Fonts' });
    for (const font of FONT_CREDITS) {
      expect(fonts).toHaveTextContent(font.name);
      expect(fonts).toHaveTextContent(font.copyright);
    }
    const licenceLinks = within(fonts).getAllByRole('link', { name: 'SIL Open Font License 1.1' });
    expect(licenceLinks.map((link) => link.getAttribute('href'))).toEqual(
      FONT_CREDITS.map((font) => `/${font.licenseFile}`),
    );
  });

  it('credits ported code with its licence', async () => {
    renderApp({ path: '/settings/licenses' });

    const code = await screen.findByRole('region', { name: 'Ported code' });
    expect(code).toHaveTextContent('jlpt-prep (furigana parser)');
    expect(code).toHaveTextContent('Copyright (c) 2026 Daniel J. Lauk');
    expect(within(code).getByRole('link', { name: 'MIT License' })).toHaveAttribute(
      'href',
      `/${CODE_CREDITS[0]?.licenseFile ?? ''}`,
    );
  });

  it('links the licences of the included libraries', async () => {
    renderApp({ path: '/settings/licenses' });

    const libraries = await screen.findByRole('region', { name: 'Libraries' });
    expect(
      within(libraries).getByRole('link', { name: 'Licences of the included libraries' }),
    ).toHaveAttribute('href', '/licenses/third-party.txt');
  });

  it('is reachable from the settings', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings' });

    await user.click(await screen.findByRole('link', { name: 'Sources & licences' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Sources & licences' }),
    ).toBeInTheDocument();
  });

  it('speaks German', async () => {
    renderApp({ path: '/settings/licenses', language: 'de' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Quellen & Lizenzen' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quellcode' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Schriften' })).toHaveTextContent('Oberfläche');
  });
});
