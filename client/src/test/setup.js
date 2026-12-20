import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom has no modal dialogs, so the open state and the focus move are simulated:
// a browser puts focus on the dialog's autofocus element, or else its first control.
HTMLDialogElement.prototype.showModal ??= function showModal() {
  this.setAttribute('open', '');
  this.querySelector('[autofocus]')?.focus() ?? this.querySelector('button, input, select, textarea, a[href]')?.focus();
};
HTMLDialogElement.prototype.close ??= function close() {
  this.removeAttribute('open');
};

// Charts watch their container's size; jsdom has no layout to watch.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
