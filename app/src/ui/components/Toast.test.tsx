import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n/i18n';
import { Toast } from './Toast';

describe('Toast', () => {
  it('announces its content and asks the parent to close it', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <I18nextProvider i18n={createI18n('de')}>
        <Toast onClose={onClose}>Gespeichert.</Toast>
      </I18nextProvider>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert.');
    await user.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
