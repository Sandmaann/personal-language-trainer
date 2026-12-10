import '@testing-library/jest-dom/vitest';
// Global IndexedDB for Dexie tests: liveQuery reads the global API when Dexie is imported.
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library only cleans up automatically when Vitest globals are enabled; we keep them off.
afterEach(() => {
  cleanup();
});

// jsdom has no modal dialogs; focus trap, Esc and backdrop are browser features, checked
// manually on the component overview page. This stand-in only toggles `open`. Tooling tests
// run without a DOM.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}

// jsdom does not lay out pages, so it has no scrolling; components may still ask for it.
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = function scrollIntoView() {
    // Nothing to scroll in jsdom.
  };
}
