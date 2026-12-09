import { useEffect } from 'react';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

/**
 * Applies the theme setting as `data-theme` on <html>. For `system` the attribute is removed,
 * so the CSS media query in tokens.css decides.
 */
export function ThemeSync() {
  const { watchSettings } = useServices();
  const settings = useWatch(watchSettings);
  const theme = settings.status === 'ready' ? settings.value.theme : undefined;

  useEffect(() => {
    // Until the settings are loaded (or if they cannot be read) the system theme applies.
    if (theme === undefined) {
      return;
    }
    const root = document.documentElement;
    if (theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.dataset['theme'] = theme;
    }
  }, [theme]);

  return null;
}
