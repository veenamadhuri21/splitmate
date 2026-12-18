import '@testing-library/jest-dom/vitest';

// jsdom does not implement the native dialog lifecycle or focus management.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};
