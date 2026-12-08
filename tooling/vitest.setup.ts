import '@testing-library/jest-dom/vitest';
// Global IndexedDB for Dexie tests: liveQuery reads the global API when Dexie is imported.
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library only cleans up automatically when Vitest globals are enabled; we keep them off.
afterEach(() => {
  cleanup();
});
