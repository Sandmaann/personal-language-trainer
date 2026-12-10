import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  KEY_ACTIONS,
  reassignKey,
  resolveKeyBindings,
  swapKeys,
  type KeyAction,
  type KeyBindingOverrides,
} from '../../domain/key-bindings';
import { KeyHint } from '../cards/KeyHint';
import { Button } from '../components/Button';
import { List, ListItem } from '../components/List';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';
import styles from './KeyboardSettingsPage.module.css';

type Capture =
  | { kind: 'idle' }
  /** Waiting for the new key; `refused` after a key that cannot be bound. */
  | { kind: 'listening'; action: KeyAction; refused: boolean }
  | { kind: 'conflict'; action: KeyAction; conflictWith: KeyAction };

/** Pressed on their own while reaching for another key, e.g. Shift for `?`. */
const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock'];

/** Lists every keyboard action; a key is changed by pressing it (SPEC §12). */
export function KeyboardSettingsPage() {
  const { t } = useTranslation();
  const { watchSettings, updateSettings } = useServices();
  const settings = useWatch(watchSettings);
  const overrides = settings.status === 'ready' ? settings.value.keyBindings : undefined;
  const bindings = resolveKeyBindings(overrides);
  const [capture, setCapture] = useState<Capture>({ kind: 'idle' });
  const [saveFailed, setSaveFailed] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const changeButtons = useRef(new Map<KeyAction, HTMLButtonElement>());
  const swapButton = useRef<HTMLButtonElement>(null);
  // Space activates a focused button on keyup; the key that was just captured must not.
  const captured = useRef(false);

  useEffect(() => {
    if (capture.kind === 'conflict') swapButton.current?.focus();
  }, [capture.kind]);

  const actionLabel = (action: KeyAction) => t(`settings.keyboard.actions.${action}`);

  const finish = (action: KeyAction) => {
    setCapture({ kind: 'idle' });
    changeButtons.current.get(action)?.focus();
  };

  const store = (next: KeyBindingOverrides) =>
    updateSettings({ keyBindings: next }).then(
      () => {
        setSaveFailed(false);
        return true;
      },
      () => {
        setSaveFailed(true);
        return false;
      },
    );

  const save = (action: KeyAction, next: KeyBindingOverrides) => {
    void store(next);
    finish(action);
  };

  const reset = () => {
    setCapture({ kind: 'idle' });
    void store({}).then(setResetDone);
  };

  const onCaptureKey = (action: KeyAction, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.repeat || MODIFIER_KEYS.includes(event.key)) return;
    // Tab keeps moving the focus; leaving the button cancels.
    if (event.key === 'Tab') return;
    event.preventDefault();
    captured.current = true;
    if (event.key === 'Escape') {
      finish(action);
      return;
    }
    // Shortcuts are single keys; Ctrl, Alt and Meta belong to the browser and the system.
    const withModifier = event.ctrlKey || event.altKey || event.metaKey;
    const result = withModifier ? undefined : reassignKey(overrides, action, event.key);
    if (result?.kind === 'assigned') save(action, result.overrides);
    else if (result?.kind === 'conflict') {
      setCapture({ kind: 'conflict', action, conflictWith: result.conflictWith });
    } else setCapture({ kind: 'listening', action, refused: true });
  };

  const status =
    capture.kind === 'listening'
      ? capture.refused
        ? t('settings.keyboard.unusable')
        : t('settings.keyboard.listening', { action: actionLabel(capture.action) })
      : resetDone
        ? t('settings.keyboard.resetDone')
        : '';

  return (
    <>
      <p>
        <Link to="/settings">{t('settings.back')}</Link>
      </p>
      <h1>{t('settings.keyboard.heading')}</h1>
      <p>{t('settings.keyboard.intro')}</p>
      <p className={styles.touchNote}>{t('settings.keyboard.touchNote')}</p>
      <p role="status" className={styles.status}>
        {status}
      </p>
      <List>
        {KEY_ACTIONS.map((action) => {
          const listening = capture.kind === 'listening' && capture.action === action;
          return (
            <ListItem key={action}>
              <div className={styles.row}>
                <span className={styles.label}>{actionLabel(action)}</span>
                <KeyHint keyName={bindings[action]} />
                <Button
                  ref={(button) => {
                    if (button) changeButtons.current.set(action, button);
                    else changeButtons.current.delete(action);
                  }}
                  aria-label={t('settings.keyboard.change', { action: actionLabel(action) })}
                  aria-pressed={listening}
                  disabled={settings.status !== 'ready'}
                  onClick={() => {
                    if (listening) return;
                    setResetDone(false);
                    setCapture({ kind: 'listening', action, refused: false });
                  }}
                  onKeyDown={(event) => {
                    if (listening) onCaptureKey(action, event);
                    // The keyup of a captured key may have landed elsewhere, e.g. on "Swap keys".
                    else captured.current = false;
                  }}
                  onKeyUp={(event) => {
                    if (!captured.current) return;
                    captured.current = false;
                    event.preventDefault();
                  }}
                  onBlur={() => {
                    if (listening) setCapture({ kind: 'idle' });
                  }}
                >
                  {listening ? t('settings.keyboard.pressKey') : t('settings.keyboard.changeShort')}
                </Button>
              </div>
              {capture.kind === 'conflict' && capture.action === action && (
                <div
                  className={styles.conflict}
                  onKeyDown={(event) => {
                    if (event.key !== 'Escape') return;
                    event.preventDefault();
                    finish(action);
                  }}
                >
                  <p role="alert">
                    {t('settings.keyboard.conflict', {
                      action: actionLabel(capture.conflictWith),
                    })}
                  </p>
                  <Button
                    ref={swapButton}
                    variant="primary"
                    onClick={() => {
                      save(action, swapKeys(overrides, action, capture.conflictWith));
                    }}
                  >
                    {t('settings.keyboard.swap')}
                  </Button>
                  <Button
                    onClick={() => {
                      finish(action);
                    }}
                  >
                    {t('settings.keyboard.cancel')}
                  </Button>
                </div>
              )}
            </ListItem>
          );
        })}
      </List>
      <p>
        <Button onClick={reset} disabled={settings.status !== 'ready'}>
          {t('settings.keyboard.reset')}
        </Button>
      </p>
      {saveFailed && <p role="alert">{t('settings.saveFailed')}</p>}
    </>
  );
}
