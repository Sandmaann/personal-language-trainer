import '@testing-library/jest-dom/vitest';
// Global IndexedDB for Dexie tests: liveQuery reads the global API when Dexie is imported.
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library only cleans up automatically when Vitest globals are enabled; we keep them off.
afterEach(() => {
  cleanup();
});

// jsdom does not lay out pages, so it has no scrolling; components may still ask for it.
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = function scrollIntoView() {
    // Nothing to scroll in jsdom.
  };
}
