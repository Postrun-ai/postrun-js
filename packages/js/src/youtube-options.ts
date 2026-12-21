import type { YouTubePostSettings } from './client/types.gen';
import type { Post } from './resources';

/**
 * The YouTube composer's publish-options model. It is the contract's
 * `YouTubePostSettings` as is, so a composer that shows only some settings still
 * sends back every setting a saved post already has. The three settings YouTube
 * requires the user to choose (title, visibility, made for kids) have no default:
 * they stay `undefined` until the user picks them.
 */
export type YouTubeOptionsValue = YouTubePostSettings;

/** Who can watch the video: `public`, `unlisted` or `private`. */
export type YouTubePrivacyStatus = NonNullable<
  YouTubePostSettings['privacy_status']
>;

/** The video's license: `youtube` (standard) or `creativeCommon`. */
export type YouTubeLicense = NonNullable<YouTubePostSettings['license']>;

/** A setting YouTube requires the user to choose before the video can upload. */
export type YouTubeRequiredField =
  | 'title'
  | 'privacy_status'
  | 'self_declared_made_for_kids';

export interface YouTubeMissingField {
  field: YouTubeRequiredField;
  /** What to tell the user, e.g. "Add a title." */
  hint: string;
}

/** The desktop Terms of Service URL YouTube's upload notice links to. */
export const YOUTUBE_TERMS_URL = 'https://www.youtube.com/t/terms';

/** The Terms of Service URL for an upload made on a mobile device. */
export const YOUTUBE_MOBILE_TERMS_URL = 'http://m.youtube.com/terms';

/**
 * The warning YouTube's API Terms of Service (§9.1) require on the screen with the
 * upload button, verbatim, split around the Terms URL so it can be a link:
 * `beforeUrl` + {@link YOUTUBE_TERMS_URL} (or the mobile URL) + `afterUrl`.
 */
export const YOUTUBE_UPLOAD_NOTICE = {
  beforeUrl:
    "By clicking 'upload,' you certify that the content you are uploading complies with the YouTube Terms of Service (including the YouTube Community Guidelines) at ",
  afterUrl:
    ". Please be sure not to violate others' copyright or privacy rights.",
} as const;

/** The visibility choices, in YouTube's order, with YouTube's own descriptions. */
export const YOUTUBE_PRIVACY_OPTIONS: readonly {
  value: YouTubePrivacyStatus;
  label: string;
  description: string;
}[] = [
  {
    value: 'public',
    label: 'Public',
    description: 'Anyone can search for and view',
  },
  {
    value: 'unlisted',
    label: 'Unlisted',
    description: 'Anyone with the link can view',
  },
  {
    value: 'private',
    label: 'Private',
    description: 'Only people you choose can view',
  },
];

/** The made-for-kids answers, worded as YouTube asks them. */
export const YOUTUBE_MADE_FOR_KIDS_OPTIONS: readonly {
  value: boolean;
  label: string;
}[] = [
  { value: true, label: "Yes, it's made for kids" },
  { value: false, label: "No, it's not made for kids" },
];

/** YouTube's notice beside the made-for-kids question, verbatim. */
export const YOUTUBE_MADE_FOR_KIDS_NOTICE =
  "Regardless of your location, you're legally required to comply with the Children's Online Privacy Protection Act (COPPA) and/or other laws. You're required to tell us whether your videos are made for kids.";

/** YouTube's help page "What's content made for kids?". */
export const YOUTUBE_MADE_FOR_KIDS_HELP_URL =
  'https://support.google.com/youtube/answer/9528076';

/** The license choices, worded as YouTube Studio shows them. */
export const YOUTUBE_LICENSE_OPTIONS: readonly {
  value: YouTubeLicense;
  label: string;
}[] = [
  { value: 'youtube', label: 'Standard YouTube License' },
  { value: 'creativeCommon', label: 'Creative Commons - Attribution' },
];

/** What YouTube does with a setting the request leaves out. */
export const YOUTUBE_DEFAULTS = {
  notify_subscribers: true,
  embeddable: true,
  license: 'youtube',
} as const satisfies Pick<
  Required<YouTubePostSettings>,
  'notify_subscribers' | 'embeddable' | 'license'
>;

const REQUIRED: readonly YouTubeMissingField[] = [
  { field: 'title', hint: 'Add a title.' },
  {
    field: 'privacy_status',
    hint: 'Choose a visibility: Public, Unlisted, or Private.',
  },
  {
    field: 'self_declared_made_for_kids',
    hint: 'Say whether this video is made for kids.',
  },
];

/** Nothing chosen: no title, no visibility, no made-for-kids answer. */
export function defaultYouTubeOptions(): YouTubeOptionsValue {
  return {};
}

function isAnswered(
  value: YouTubeOptionsValue,
  field: YouTubeRequiredField,
): boolean {
  switch (field) {
    case 'title':
      return (value.title ?? '').trim().length > 0;
    case 'privacy_status':
      return value.privacy_status !== undefined;
    case 'self_declared_made_for_kids':
      return value.self_declared_made_for_kids !== undefined;
  }
}

/** The required settings still unanswered, in the order a form asks them. The
 * API refuses to publish until each is set. */
export function youtubeMissingFields(
  value: YouTubeOptionsValue,
): YouTubeMissingField[] {
  return REQUIRED.filter(({ field }) => !isAnswered(value, field));
}

/** True once title, visibility and made for kids are all answered. Limits (title
 * length, description bytes, tags) come from `POST /v1/posts/validate`'s `usage`. */
export function youtubeOptionsReady(value: YouTubeOptionsValue): boolean {
  return youtubeMissingFields(value).length === 0;
}

/** The `youtube` settings to send. User text goes out exactly as typed; an empty
 * tag list is left out. */
export function youtubeSettings(
  value: YouTubeOptionsValue,
): YouTubePostSettings {
  const { tags, ...rest } = value;
  return tags && tags.length > 0 ? { ...rest, tags } : rest;
}

type YouTubeReadSettings = Extract<
  Post['variants'][number],
  { platform: 'youtube' }
>['settings'];

/** The options for editing a saved post: its YouTube settings, every one kept. */
export function youtubeOptionsFromSettings(
  settings: YouTubeReadSettings,
): YouTubeOptionsValue {
  return { ...settings };
}

/** Add the comma-separated tags in `input` to `tags`: each trimmed, blanks and
 * tags already present skipped. */
export function addYouTubeTags(
  tags: readonly string[],
  input: string,
): string[] {
  const next = [...tags];
  for (const raw of input.split(',')) {
    const tag = raw.trim();
    if (tag && !next.includes(tag)) {
      next.push(tag);
    }
  }
  return next;
}
