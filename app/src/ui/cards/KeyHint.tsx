import { useTranslation } from 'react-i18next';

const NAMED_KEY_LABELS = {
  ' ': 'keys.space',
  Enter: 'keys.enter',
  Escape: 'keys.escape',
  Backspace: 'keys.backspace',
  Tab: 'keys.tab',
} as const;

function isNamedKey(keyName: string): keyName is keyof typeof NAMED_KEY_LABELS {
  return Object.hasOwn(NAMED_KEY_LABELS, keyName);
}

/** Shows a key from the key bindings as the learner sees it on the keyboard. */
export function KeyHint({ keyName }: { keyName: string }) {
  const { t } = useTranslation();
  return <kbd>{isNamedKey(keyName) ? t(NAMED_KEY_LABELS[keyName]) : keyName.toUpperCase()}</kbd>;
}

/** Value for `aria-keyshortcuts`, which names keys like `Space` and `Enter`. */
export function ariaKey(keyName: string): string {
  if (keyName === ' ') return 'Space';
  return isNamedKey(keyName) ? keyName : keyName.toUpperCase();
}
