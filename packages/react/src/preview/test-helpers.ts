import type { MediaResource, MediaTarget } from '@postrun/js';
import { within } from '@testing-library/react';
import { vi } from 'vitest';

import type { PreviewConnection } from './types';

const LINE_PX = 20;

/**
 * jsdom has no layout, so fake one for the caption fold: text wraps every
 * `charsPerLine` characters into 20px lines, and `offsetHeight` follows. The
 * returned `resize` changes the wrap width (a narrower or wider card).
 */
export function fakeTextLayout(charsPerLine: number) {
  let perLine = charsPerLine;
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
    function (this: HTMLElement) {
      return Math.ceil((this.textContent ?? '').length / perLine) * LINE_PX;
    },
  );
  return {
    resize(next: number) {
      perLine = next;
    },
  };
}

/**
 * Shared preview-test fixtures. Builds real SDK shapes (`MediaResource`,
 * `PreviewConnection`) so the component tests exercise the actual resolver path
 * — never hand-rolled preview media.
 */

/** A `PreviewConnection` (the slice the cards read off a `Connection`). */
export function connection(
  over: Partial<PreviewConnection> = {},
): PreviewConnection {
  return {
    platform: 'x',
    username: 'acmestudio',
    avatar_url: 'https://cdn.test/a.png',
    external_account_name: 'Acme Studio',
    ...over,
  };
}

/** A ready image asset with a rendition produced for `target` (default `x`). */
export function readyMedia(
  id: string,
  target: MediaTarget = 'x',
  over: Partial<MediaResource> = {},
): MediaResource {
  return mediaAsset(id, {
    per_platform: {
      [target]: {
        status: 'ready',
        url: `https://cdn.test/${id}.jpg`,
        width: 1080,
        height: 1080,
        bytes: 1,
        warnings: [],
        errors: [],
      },
    },
    ...over,
  });
}

/** A ready VIDEO asset with a rendition for `target`. */
export function readyVideo(
  id: string,
  target: MediaTarget = 'x',
): MediaResource {
  return mediaAsset(id, {
    kind: 'video',
    content_type: 'video/mp4',
    source: {
      format: 'video/mp4',
      bytes: 1,
      width: 1080,
      height: 1920,
      duration_ms: 5000,
    },
    per_platform: {
      [target]: {
        status: 'ready',
        url: `https://cdn.test/${id}.mp4`,
        width: 1080,
        height: 1920,
        bytes: 1,
        warnings: [],
        errors: [],
      },
    },
  });
}

/** A still-processing asset (no rendition url yet). */
export function processingMedia(id: string): MediaResource {
  return mediaAsset(id, {
    status: 'processing',
    progress: { stage: 'transcoding', percent: 40 },
    per_platform: {},
  });
}

/** The base asset shell (all required `MediaResource` fields). */
export function mediaAsset(
  id: string,
  over: Partial<MediaResource> = {},
): MediaResource {
  return {
    id,
    object: 'media',
    profile_id: 'prof_1',
    kind: 'image',
    content_type: 'image/jpeg',
    status: 'ready',
    progress: { stage: 'done', percent: 100 },
    raw: false,
    error: null,
    source: {
      format: 'image/jpeg',
      bytes: 1,
      width: 1080,
      height: 1080,
      duration_ms: null,
    },
    alt_text: null,
    per_platform: {},
    external_id: null,
    metadata: {},
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...over,
  };
}

/** A ready image asset whose `target` rendition is `width` × `height`. */
export function photoSized(
  id: string,
  target: MediaTarget,
  { width, height }: { width: number; height: number },
): MediaResource {
  return mediaAsset(id, {
    per_platform: {
      [target]: {
        status: 'ready',
        url: `https://cdn.test/${id}.jpg`,
        width,
        height,
        bytes: 1,
        warnings: [],
        errors: [],
      },
    },
  });
}

/** A ready video asset whose `target` rendition is `width` × `height`. */
export function videoSized(
  id: string,
  target: MediaTarget,
  { width, height }: { width: number; height: number },
): MediaResource {
  return mediaAsset(id, {
    kind: 'video',
    content_type: 'video/mp4',
    per_platform: {
      [target]: {
        status: 'ready',
        url: `https://cdn.test/${id}.mp4`,
        width,
        height,
        bytes: 1,
        warnings: [],
        errors: [],
      },
    },
  });
}

/** The element a preview renders inside its shadow root, which `screen` and
 * `container` queries never reach. `index` picks one of several previews. */
export function previewBody(index = 0): HTMLElement {
  const body = document.querySelectorAll('[data-pr-preview]')[index]?.shadowRoot?.firstElementChild;
  if (!(body instanceof HTMLElement)) {
    throw new Error('no preview rendered into a shadow root');
  }
  return body;
}

/** testing-library queries scoped to a preview's shadow root. */
export function inPreview(index = 0) {
  return within(previewBody(index));
}

/** The element a render produced: a preview's shadow host, which carries the
 * customer's `className` and `style`. */
export function hostOf(container: HTMLElement): HTMLElement {
  const host = container.firstElementChild;
  if (!(host instanceof HTMLElement)) {
    throw new Error('the preview did not render an element');
  }
  return host;
}

/** The card element a render produced: the preview's own frame inside its
 * shadow root, or the render's root when nothing is isolated. */
export function cardOf(container: HTMLElement): HTMLElement {
  const host = container.firstElementChild;
  const card = host?.shadowRoot ? host.shadowRoot.firstElementChild?.lastElementChild : host;
  if (!(card instanceof HTMLElement)) {
    throw new Error('the card did not render an element');
  }
  return card;
}

/** Every rendered overlay box, as numbers in percent of its frame. */
export function overlayBoxes(): { left: number; top: number; width: number; height: number }[] {
  const scope = document.querySelector('[data-pr-preview]')?.shadowRoot ?? document;
  return Array.from(scope.querySelectorAll('[data-pr-media-overlay]'), (box) => {
    if (!(box instanceof HTMLElement)) {
      throw new Error('an overlay box that is not an element');
    }
    return {
      left: parseFloat(box.style.left),
      top: parseFloat(box.style.top),
      width: parseFloat(box.style.width),
      height: parseFloat(box.style.height),
    };
  });
}

/**
 * Embla reads `matchMedia`, `IntersectionObserver` and `ResizeObserver` off the
 * element's window, and jsdom has none of them. Returns the undo.
 */
export function stubEmblaGlobals(): () => void {
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  const stubs = {
    matchMedia: (media: string) => ({
      matches: false,
      media,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
  };
  for (const [name, value] of Object.entries(stubs)) {
    Object.defineProperty(window, name, { writable: true, configurable: true, value });
  }
  return () => {
    for (const name of Object.keys(stubs)) {
      Reflect.deleteProperty(window, name);
    }
  };
}
