import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n/i18n';
import { Dialog } from './Dialog';

// Modal dialogs come from the jsdom stand-in in tooling/vitest.setup.ts.

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <I18nextProvider i18n={createI18n('en')}>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      <Dialog
        open={open}
        title="Delete card"
        onClose={() => {
          setOpen(false);
        }}
      >
        <p>The card goes away.</p>
      </Dialog>
    </I18nextProvider>
  );
}

describe('Dialog', () => {
  it('opens as a dialog named by its title', async () => {
    const user = userEvent.setup();
    render(<Example />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open' }));

    expect(screen.getByRole('dialog', { name: 'Delete card' })).toBeInTheDocument();
    expect(screen.getByText('The card goes away.')).toBeVisible();
  });

  it('closes with its translated close button', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Open' }));

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on Esc (the browser fires cancel)', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Open' }));

    const cancel = new Event('cancel', { cancelable: true });
    screen.getByRole('dialog').dispatchEvent(cancel);

    expect(cancel.defaultPrevented).toBe(true);
    expect(await screen.findByRole('button', { name: 'Open' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes only the inner dialog when it is cancelled', () => {
    const onOuterClose = vi.fn();
    const onInnerClose = vi.fn();
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <Dialog open title="Outer" onClose={onOuterClose}>
          <Dialog open title="Inner" onClose={onInnerClose}>
            <p>inside</p>
          </Dialog>
        </Dialog>
      </I18nextProvider>,
    );

    screen
      .getByRole('dialog', { name: 'Inner' })
      .dispatchEvent(new Event('cancel', { cancelable: true }));

    expect(onInnerClose).toHaveBeenCalledOnce();
    expect(onOuterClose).not.toHaveBeenCalled();
  });
});
