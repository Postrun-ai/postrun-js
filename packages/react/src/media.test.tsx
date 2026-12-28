import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { PostrunError, uploadFile } from '@postrun/js';

import { mediaListInfiniteQueryKey, mediaListOptions } from '@postrun/js/query';

import { usePostrun } from './context';
import {
  useDeleteMedia,
  useMedia,
  useMediaInfinite,
  useMediaUpload,
  useUpdateMedia,
} from './media';
import { usePostrunQuery } from './query';
import { pollingWrapper, recordFetch, testWrapper } from './test-utils';

const useMediaList = () =>
  usePostrunQuery((client) => mediaListOptions({ client }));

// Mock the upload seam so tests never touch the real Uppy multipart engine —
// preserving the rest of @postrun/js (createPostrunClient, PostrunError, …).
vi.mock('@postrun/js', async (importActual) => {
  const actual = await importActual<typeof import('@postrun/js')>();
  return {
    ...actual,
    uploadFile: vi.fn(async (_file, opts) => opts?.onProgress?.(1)),
  };
});

const mockedUpload = vi.mocked(uploadFile);

/** The default upload behaviour: report 100% and resolve. The util signature is
 *  `(file, { mediaId, session, client, onProgress?, signal? })`. */
const defaultUpload = async (
  _file: unknown,
  opts?: { onProgress?: (fraction: number) => void },
) => opts?.onProgress?.(1);

/** Map a status to the `progress` the API would report alongside it. */
function progressFor(status: string) {
  if (status === 'ready' || status === 'failed') {
    return { stage: 'done', percent: 100 };
  }
  if (status === 'processing') return { stage: 'transcoding', percent: 65 };
  return { stage: 'queued', percent: 0 };
}

const MEDIA = {
  id: 'med_1',
  object: 'media',
  profile_id: 'prof_1',
  kind: 'video',
  status: 'ready',
  progress: { stage: 'done', percent: 100 },
  raw: false,
  error: null,
  source: { format: 'video/mp4', bytes: 1000, width: 1080, height: 1920, duration_ms: 5000 },
  alt_text: null,
  per_platform: {
    instagram: { status: 'ready', url: 'https://cdn/ig.mp4', width: 1080, height: 1920, bytes: 900, warnings: [], errors: [] },
  },
  external_id: null,
  metadata: {},
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const UPLOAD_SESSION = {
  upload_id: 'upl_1',
  key: 'media/med_1/source',
  part_size: 8_388_608,
  expires_at: '2026-01-01T00:10:00Z',
};

const MEDIA_LIST = {
  object: 'list',
  data: [MEDIA],
  total: 1,
  limit: 20,
  offset: 0,
  has_more: false,
};

/** Route fetch for the media flow; record requests for assertions. */
function mockMedia(getStatuses: string[] = ['ready']) {
  const calls: Request[] = [];
  let getIndex = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(request);
      const url = new URL(request.url);
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        });

      if (request.method === 'POST' && url.pathname.endsWith('/media')) {
        return json({ ...MEDIA, status: 'uploading', upload: UPLOAD_SESSION }, 201);
      }
      if (request.method === 'GET' && url.pathname.endsWith('/media')) {
        return json(MEDIA_LIST);
      }
      if (request.method === 'GET' && url.pathname.includes('/media/')) {
        const status = getStatuses[Math.min(getIndex++, getStatuses.length - 1)]!;
        return json({ ...MEDIA, status, progress: progressFor(status) });
      }
      if (request.method === 'PATCH') return json(MEDIA);
      if (request.method === 'DELETE')
        return json({ id: 'med_1', object: 'media', deleted: true });
      return json({}, 404);
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  mockedUpload.mockImplementation(defaultUpload);
});

function videoFile() {
  return new File(['bytes'], 'reel.mp4', { type: 'video/mp4' });
}

test('useMediaUpload (single file) uploads, polls to ready, surfaces per_platform, and resolves the awaited asset — sending NO kind/content_type so the API auto-detects', async () => {
  const calls = mockMedia(['ready']);
  const { result } = renderHook(() => useMediaUpload(), { wrapper: testWrapper() });

  let assets: Array<{ per_platform: Record<string, { status: string }> }> = [];
  await act(async () => {
    // Single-file usage: pass ONE File, await the batch, destructure the asset.
    assets = await result.current.add(videoFile(), {
      profileId: 'prof_1',
      targets: ['instagram'],
    });
  });

  const post = calls.find((c) => c.method === 'POST')!;
  const body = (await post.json()) as Record<string, unknown>;
  // The API sniffs kind/content_type from the bytes — the hook forwards NEITHER.
  expect(body).toMatchObject({ profile_id: 'prof_1', targets: ['instagram'] });
  expect('kind' in body).toBe(false);
  expect('content_type' in body).toBe(false);
  expect(result.current.items).toHaveLength(1);
  expect(result.current.items[0]?.status).toBe('ready');
  expect(result.current.items[0]?.progress).toBe(1);
  expect(result.current.ready).toHaveLength(1);
  expect(assets).toHaveLength(1);
  const [asset] = assets;
  expect(asset!.per_platform.instagram!.status).toBe('ready');
});

test('useMediaUpload keeps polling while the asset is still processing', async () => {
  mockMedia(['processing', 'processing', 'ready']);
  const { result } = renderHook(() => useMediaUpload(), { wrapper: testWrapper() });

  await act(async () => {
    await result.current.add(videoFile(), { profileId: 'prof_1', targets: ['instagram'] });
  });

  expect(result.current.items[0]?.status).toBe('ready');
});

test('useUpdateMedia extends targets via PATCH', async () => {
  const calls = mockMedia();
  const { result } = renderHook(() => useUpdateMedia(), { wrapper: testWrapper() });

  await act(async () => {
    await result.current.mutateAsync({ id: 'med_1', targets: ['x', 'linkedin'] });
  });

  const patch = calls.find((c) => c.method === 'PATCH')!;
  expect(new URL(patch.url).pathname).toMatch(/\/media\/med_1$/);
  expect(await patch.json()).toEqual({ targets: ['x', 'linkedin'] });
});

test('useDeleteMedia deletes by id', async () => {
  const calls = mockMedia();
  const { result } = renderHook(() => useDeleteMedia(), { wrapper: testWrapper() });

  await act(async () => {
    await result.current.mutateAsync('med_1');
  });

  const del = calls.find((c) => c.method === 'DELETE')!;
  expect(new URL(del.url).pathname).toMatch(/\/media\/med_1$/);
});

test('useMedia retrieves an asset by id', async () => {
  mockMedia();
  const { result } = renderHook(() => useMedia('med_1'), { wrapper: testWrapper() });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.id).toBe('med_1');
});

test('useMediaUpload uploads a file with no MIME type fine — the API detects kind/content_type', async () => {
  const calls = mockMedia(['ready']);
  const { result } = renderHook(() => useMediaUpload(), { wrapper: testWrapper() });
  const typeless = new File(['bytes'], 'blob'); // no MIME type

  let assets: unknown[] = ['unset'];
  await act(async () => {
    assets = await result.current.add(typeless, { profileId: 'prof_1' });
  });

  // No client-side throw, no fabricated metadata — the POST omits both fields.
  const post = calls.find((c) => c.method === 'POST')!;
  const body = (await post.json()) as Record<string, unknown>;
  expect('kind' in body).toBe(false);
  expect('content_type' in body).toBe(false);
  expect(assets).toHaveLength(1);
  expect(result.current.items[0]?.status).toBe('ready');
});

test('useMediaUpload uploads many files, settling each into `ready`', async () => {
  mockMedia(['ready']);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile(), videoFile()], {
      profileId: 'prof_1',
      targets: ['instagram'],
    });
  });

  await waitFor(() => expect(result.current.isUploading).toBe(false));
  expect(result.current.items).toHaveLength(2);
  expect(result.current.items.every((item) => item.status === 'ready')).toBe(
    true,
  );
  expect(result.current.ready).toHaveLength(2);
});

test('useMediaUpload add resolves to the settled assets for the batch, in order', async () => {
  mockMedia(['ready']);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  let assets: Array<{ id: string }> = [];
  await act(async () => {
    assets = await result.current.add([videoFile(), videoFile()], {
      profileId: 'prof_1',
      targets: ['instagram'],
    });
  });

  expect(assets).toHaveLength(2);
  expect(assets.every((asset) => asset.id === 'med_1')).toBe(true);
});

test('useMediaUpload caps in-flight uploads at the concurrency limit', async () => {
  mockMedia(['ready']);

  // Hold every upload open so we can observe how many run at once.
  let active = 0;
  let maxActive = 0;
  const releases: Array<() => void> = [];
  mockedUpload.mockImplementation(async (_f, opts) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise<void>((resolve) => {
      releases.push(() => {
        active -= 1;
        opts?.onProgress?.(1);
        resolve();
      });
    });
  });

  const { result } = renderHook(() => useMediaUpload({ concurrency: 2 }), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile(), videoFile(), videoFile()], {
      profileId: 'prof_1',
      targets: ['instagram'],
    });
  });

  // Only 2 of the 3 start — the gate holds the third back.
  await waitFor(() => expect(releases).toHaveLength(2));
  expect(maxActive).toBe(2);

  // Release the first; the queued third now gets its slot.
  await act(async () => {
    releases[0]!();
  });
  await waitFor(() => expect(releases).toHaveLength(3));
  expect(maxActive).toBe(2);

  // Drain the rest and let everything settle.
  await act(async () => {
    releases[1]!();
    releases[2]!();
  });
  await waitFor(() => expect(result.current.isUploading).toBe(false));
  expect(result.current.ready).toHaveLength(3);
});

test('useMediaUpload surfaces live progress.stage while processing', async () => {
  mockMedia(['processing', 'processing', 'ready']);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile()], {
      profileId: 'prof_1',
      targets: ['instagram'],
    });
  });

  // While processing, the poll ticks surface the server's progress.
  await waitFor(
    () =>
      expect(result.current.items[0]?.media?.progress.stage).toBe(
        'transcoding',
      ),
    { timeout: 4000 },
  );
  expect(result.current.items[0]?.media?.progress.percent).toBe(65);

  await waitFor(() => expect(result.current.items[0]?.status).toBe('ready'), {
    timeout: 8000,
  });
  expect(result.current.items[0]?.media?.progress.stage).toBe('done');
}, 12000);

test('useMediaUpload remove drops an item and aborts it in flight', async () => {
  mockMedia(['ready']);

  const releases: Array<() => void> = [];
  mockedUpload.mockImplementation(
    async () =>
      new Promise<void>((resolve) => {
        releases.push(resolve);
      }),
  );

  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile(), videoFile()], {
      profileId: 'prof_1',
      targets: ['instagram'],
    });
  });

  await waitFor(() => expect(result.current.items).toHaveLength(2));
  const victim = result.current.items[0]!.id;

  await act(async () => {
    result.current.remove(victim);
  });

  expect(result.current.items).toHaveLength(1);
  expect(result.current.items.some((item) => item.id === victim)).toBe(false);

  await act(async () => {
    releases.forEach((release) => release());
  });
});

function uploadUntilAborted(
  _file: Blob,
  { signal }: { signal?: AbortSignal },
): Promise<void> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener(
      'abort',
      () => reject(new DOMException('Upload aborted', 'AbortError')),
      { once: true },
    );
  });
}

const isAbortRequest = (request: Request) =>
  request.method === 'POST' &&
  new URL(request.url).pathname.endsWith('/media/med_1/multipart/abort');

test('useMediaUpload remove discards the server upload of an item still sending bytes', async () => {
  const calls = mockMedia(['ready']);
  mockedUpload.mockImplementation(uploadUntilAborted);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile()], { profileId: 'prof_1' });
  });
  await waitFor(() => expect(mockedUpload).toHaveBeenCalled());

  await act(async () => {
    result.current.remove(result.current.items[0]!.id);
  });

  await waitFor(() => expect(calls.filter(isAbortRequest)).toHaveLength(1));
});

test('useMediaUpload reset discards the server upload of an item still sending bytes', async () => {
  const calls = mockMedia(['ready']);
  mockedUpload.mockImplementation(uploadUntilAborted);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile()], { profileId: 'prof_1' });
  });
  await waitFor(() => expect(mockedUpload).toHaveBeenCalled());

  await act(async () => {
    result.current.reset();
  });

  await waitFor(() => expect(calls.filter(isAbortRequest)).toHaveLength(1));
});

test('useMediaUpload leaves the server upload open when sending the bytes fails', async () => {
  const calls = mockMedia(['ready']);
  const failure = new Error('Multipart upload failed.');
  mockedUpload.mockRejectedValueOnce(failure);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    await result.current.add([videoFile()], { profileId: 'prof_1' });
  });

  expect(result.current.items[0]).toMatchObject({
    status: 'failed',
    error: failure,
  });
  expect(calls.filter(isAbortRequest)).toHaveLength(0);
});

test('useMediaUpload reset clears every item', async () => {
  mockMedia(['ready']);
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile()], { profileId: 'prof_1' });
  });
  await waitFor(() => expect(result.current.items).toHaveLength(1));

  await act(async () => {
    result.current.reset();
  });
  expect(result.current.items).toHaveLength(0);
  expect(result.current.isUploading).toBe(false);
});

test('a delete invalidates the cached list so it refetches', async () => {
  const calls = mockMedia();
  const listGets = () =>
    calls.filter(
      (c) => c.method === 'GET' && /\/media$/.test(new URL(c.url).pathname),
    ).length;

  const { result } = renderHook(
    () => ({ list: useMediaList(), remove: useDeleteMedia() }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
  const before = listGets();

  await act(async () => {
    await result.current.remove.mutateAsync('med_1');
  });

  await waitFor(() => expect(listGets()).toBeGreaterThan(before));
});

test('useMediaUpload onCreated fires once per file with the media id while the bytes are still uploading', async () => {
  mockMedia(['ready']);
  const releases: Array<() => void> = [];
  mockedUpload.mockImplementation(
    async () =>
      new Promise<void>((resolve) => {
        releases.push(resolve);
      }),
  );
  const onCreated = vi.fn();
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    result.current.add([videoFile(), videoFile()], {
      profileId: 'prof_1',
      targets: ['instagram'],
      onCreated,
    });
  });

  await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(2));
  expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'med_1' }));
  expect(releases).toHaveLength(2);
  expect(result.current.items.every((item) => item.status === 'uploading')).toBe(
    true,
  );

  await act(async () => {
    releases.forEach((release) => release());
  });
  await waitFor(() => expect(result.current.isUploading).toBe(false));
  expect(onCreated).toHaveBeenCalledTimes(2);
});

test('useMediaUpload onCreated never fires when creating the media fails', async () => {
  recordFetch({ code: 'forbidden', detail: 'Nope.' }, 403);
  const onCreated = vi.fn();
  const { result } = renderHook(() => useMediaUpload(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    await result.current.add(videoFile(), { profileId: 'prof_1', onCreated });
  });

  expect(result.current.items[0]?.status).toBe('failed');
  expect(result.current.items[0]?.error).toBeInstanceOf(PostrunError);
  expect(onCreated).not.toHaveBeenCalled();
});

interface ServedAsset {
  id: string;
  status: string;
  alt_text: string | null;
}

/** A server holding assets: reads list or return them, writes change them. A
 * created asset is `med_2`, and reads of it answer the next of `statuses`. */
function serveAssets(statuses: string[] = ['ready']) {
  let assets: ServedAsset[] = [{ ...MEDIA, alt_text: 'old' }];
  let read = 0;
  const calls: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(request);
      const path = new URL(request.url).pathname;
      const id = path.split('/').pop();
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        });

      if (request.method === 'POST') {
        assets = [{ ...MEDIA, id: 'med_2', alt_text: 'new' }, ...assets];
        return json({ ...MEDIA, id: 'med_2', status: 'uploading', upload: UPLOAD_SESSION }, 201);
      }
      if (request.method === 'PATCH') {
        const body: Record<string, unknown> = await request.json();
        assets = assets.map((asset) => (asset.id === id ? { ...asset, ...body } : asset));
        return json(assets.find((asset) => asset.id === id));
      }
      if (request.method === 'DELETE') {
        assets = assets.filter((asset) => asset.id !== id);
        return json({ id, object: 'media', deleted: true });
      }
      if (path.endsWith('/media')) {
        return json({ ...MEDIA_LIST, data: assets, total: assets.length });
      }
      const status = statuses[Math.min(read++, statuses.length - 1)]!;
      return json({ ...assets.find((asset) => asset.id === id), status, progress: progressFor(status) });
    }),
  );
  return calls;
}

const altsOf = (assets: readonly { alt_text: string | null }[] | undefined) =>
  assets?.map(({ alt_text }) => alt_text);

const assetReads = (calls: Request[], id: string) =>
  calls.filter(
    (call) => call.method === 'GET' && new URL(call.url).pathname.endsWith(`/media/${id}`),
  ).length;

test('an update shows in the asset with no new read, and in the mounted list', async () => {
  const calls = serveAssets();
  const { result } = renderHook(
    () => ({
      asset: useMedia('med_1'),
      library: useMediaInfinite(),
      update: useUpdateMedia(),
    }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.asset.isSuccess).toBe(true));
  await waitFor(() => expect(result.current.library.items).toHaveLength(1));
  const reads = assetReads(calls, 'med_1');

  await act(() => result.current.update.mutateAsync({ id: 'med_1', alt_text: 'edited' }));

  await waitFor(() => expect(result.current.asset.data?.alt_text).toBe('edited'));
  await waitFor(() => expect(altsOf(result.current.library.items)).toEqual(['edited']));
  expect(assetReads(calls, 'med_1')).toBe(reads);
});

test('an uploaded asset is cached and shows in the mounted list', async () => {
  serveAssets();
  const wrapper = testWrapper();
  const { result } = renderHook(
    () => ({ library: useMediaInfinite(), upload: useMediaUpload() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.library.items).toHaveLength(1));

  await act(() => result.current.upload.add(videoFile(), { profileId: 'prof_1' }));

  await waitFor(() => expect(altsOf(result.current.library.items)).toEqual(['new', 'old']));
  const opened = renderHook(() => useMedia('med_2'), { wrapper });
  expect(opened.result.current.data?.status).toBe('ready');
});

test('a deleted asset is forgotten', async () => {
  serveAssets();
  const wrapper = testWrapper();
  const opened = renderHook(() => useMedia('med_1'), { wrapper });
  await waitFor(() => expect(opened.result.current.isSuccess).toBe(true));
  opened.unmount();
  const { result } = renderHook(() => useDeleteMedia(), { wrapper });

  await act(() => result.current.mutateAsync('med_1'));

  const reopened = renderHook(() => useMedia('med_1'), { wrapper });
  expect(reopened.result.current.data).toBeUndefined();
});

test('useMedia polls while the asset is processing, then stops once ready', async () => {
  vi.useFakeTimers();
  try {
    const calls = serveAssets(['uploading', 'processing', 'ready']);
    const { result } = renderHook(() => useMedia('med_1'), { wrapper: pollingWrapper() });

    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.data?.status).toBe('uploading');
    expect(assetReads(calls, 'med_1')).toBe(1);

    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(assetReads(calls, 'med_1')).toBe(2);

    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(assetReads(calls, 'med_1')).toBe(3);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(result.current.data?.status).toBe('ready');

    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(assetReads(calls, 'med_1')).toBe(3);
  } finally {
    vi.useRealTimers();
  }
});

test('an asset with no id yet sends no request', async () => {
  const calls = serveAssets();
  renderHook(() => useMedia(''), { wrapper: testWrapper() });

  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  expect(calls).toEqual([]);
});

test('the load-more list is cached under the generated key for its filters, whatever the page size', async () => {
  const calls = serveAssets();
  const filters = { profile_id: 'prof_1' };
  const { result } = renderHook(
    () => ({ library: useMediaInfinite(filters, { pageSize: 5 }), sdk: usePostrun() }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.library.items).toHaveLength(1));
  const { client, queryClient } = result.current.sdk;

  const cached = queryClient.getQueryData<{ pages: { data: unknown[] }[] }>(
    mediaListInfiniteQueryKey({ client, query: filters }),
  );

  expect(cached?.pages[0]?.data).toHaveLength(1);
  expect(new URL(calls[0]!.url).searchParams.get('limit')).toBe('5');
});
