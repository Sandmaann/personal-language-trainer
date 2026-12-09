import {
  DEFAULT_KEY_BINDINGS,
  resolveKeyBindings,
  type KeyBindings,
} from '../../domain/key-bindings';
import { useServices } from '../services-context';
import { useWatch } from './use-watch';

/** The learner's key bindings; the defaults until the settings are loaded. */
export function useKeyBindings(): KeyBindings {
  const { watchSettings } = useServices();
  const settings = useWatch(watchSettings);
  return settings.status === 'ready'
    ? resolveKeyBindings(settings.value.keyBindings)
    : DEFAULT_KEY_BINDINGS;
}
