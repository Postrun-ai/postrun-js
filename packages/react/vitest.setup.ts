import { transferableAbortController } from 'node:util';

// Vitest 3 replaces Node's AbortController with jsdom's, whose signal Node's
// `Request` refuses.
const { constructor, signal } = transferableAbortController();
Object.assign(globalThis, {
  AbortController: constructor,
  AbortSignal: signal.constructor,
});
