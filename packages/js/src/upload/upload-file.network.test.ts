import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { createPostrunClient } from '../client';
import type { MultipartSession } from './upload-file';
import { uploadFile } from './upload-file';

const SESSION: MultipartSession = {
  upload_id: 'upl_123',
  key: 'media/med_1/source',
  part_size: 8_388_608,
  expires_at: '2026-06-21T12:10:00Z',
};

const PART_URL = 'https://r2.test/part';
const ABORT_REQUEST = 'POST /v1/media/med_1/multipart/abort';

type Reply = { status: number; body?: unknown };
type Route = 'sign' | 'complete' | 'abort';

let sent: string[];
let replies: Record<Route, Reply>;
let partStatus: number;
let onPartSent: (() => void) | undefined;
let unhandled: unknown[];

const recordUnhandled = (reason: unknown) => unhandled.push(reason);

function problem(status: number): Reply {
  return {
    status,
    body: {
      type: 'https://postrun.ai/docs/errors/conflict',
      title: 'Conflict',
      status,
      code: 'conflict',
      detail: 'The media asset has no upload in progress.',
      display_error: 'Something went wrong.',
      request_id: 'req_1',
    },
  };
}

function routeOf(pathname: string): Route {
  if (pathname.endsWith('/multipart/sign')) return 'sign';
  if (pathname.endsWith('/multipart/complete')) return 'complete';
  if (pathname.endsWith('/multipart/abort')) return 'abort';
  throw new Error(`Unexpected request ${pathname}`);
}

class FakeXhr extends EventTarget {
  status = 0;
  responseText = '';
  responseType = '';
  upload = new EventTarget();
  #url = '';
  #aborted = false;

  open(method: string, url: string) {
    this.#url = url;
    sent.push(`${method} ${url}`);
  }

  setRequestHeader() {}

  getAllResponseHeaders() {
    return 'etag: "aaa"\r\n';
  }

  send() {
    onPartSent?.();
    setTimeout(() => {
      if (this.#aborted) return;
      this.status = partStatus;
      this.dispatchEvent(new Event('load'));
    }, 0);
  }

  abort() {
    this.#aborted = true;
    sent.push(`ABORT ${this.#url}`);
    this.dispatchEvent(new Event('abort'));
  }
}

beforeEach(() => {
  sent = [];
  partStatus = 200;
  onPartSent = undefined;
  unhandled = [];
  replies = {
    sign: { status: 200, body: { url: PART_URL } },
    complete: {
      status: 200,
      body: { id: 'med_1', object: 'media', status: 'processing' },
    },
    abort: problem(409),
  };
  process.on('unhandledRejection', recordUnhandled);
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const { pathname } = new URL(request.url);
      sent.push(`${request.method} ${pathname}`);
      const reply = replies[routeOf(pathname)];
      return new Response(JSON.stringify(reply.body), {
        status: reply.status,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
});

afterEach(() => {
  process.off('unhandledRejection', recordUnhandled);
  vi.unstubAllGlobals();
});

function upload(signal?: AbortSignal): Promise<unknown> {
  return uploadFile(new File(['x'], 'a.mp4', { type: 'video/mp4' }), {
    mediaId: 'med_1',
    session: SESSION,
    client: createPostrunClient({
      getToken: () => 'tok',
      baseUrl: 'https://api.test/v1',
    }),
    signal,
  }).then(
    () => 'resolved',
    (error: unknown) => error,
  );
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50));
}

test('a successful upload signs, sends the part and completes', async () => {
  expect(await upload()).toBe('resolved');
  await settle();

  expect(sent).toEqual([
    'POST /v1/media/med_1/multipart/sign',
    `PUT ${PART_URL}`,
    'POST /v1/media/med_1/multipart/complete',
  ]);
});

test.each([
  ['the part PUT is refused', () => (partStatus = 403)],
  ['complete is refused', () => (replies.complete = problem(409))],
])(
  'when %s, the upload rejects and the server upload is left alone',
  async (_case, fail) => {
    fail();

    expect(await upload()).toBeInstanceOf(Error);
    await settle();

    expect({ sent, unhandled }).toEqual({
      sent: expect.not.arrayContaining([ABORT_REQUEST]),
      unhandled: [],
    });
  },
);

test('aborting the signal stops the bytes and leaves the server upload alone', async () => {
  const controller = new AbortController();
  onPartSent = () => controller.abort();

  const result = await upload(controller.signal);
  await settle();

  expect(result).toMatchObject({ name: 'AbortError' });
  expect(sent).toContain(`ABORT ${PART_URL}`);
  expect({ sent, unhandled }).toEqual({
    sent: expect.not.arrayContaining([ABORT_REQUEST]),
    unhandled: [],
  });
});
