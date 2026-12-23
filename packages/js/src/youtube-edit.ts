import type { PostVariant, YouTubePrivacyStatus } from './client/types.gen';
import type { EditPostVariantInput } from './resources';

/** The most characters YouTube allows in a video title. */
export const YOUTUBE_TITLE_MAX_LENGTH = 100;

/** The most characters YouTube allows in a video description. */
export const YOUTUBE_DESCRIPTION_MAX_LENGTH = 5000;

/** What a user can change on a published YouTube video, as a form holds it. */
export interface YouTubeVideoDetails {
  title: string;
  description: string;
  /** `null` until the user chooses one. */
  privacy: YouTubePrivacyStatus | null;
}

export type YouTubeVideoField = keyof YouTubeVideoDetails;

/** What to tell the user under each field YouTube would refuse. */
export type YouTubeVideoProblems = Partial<Record<YouTubeVideoField, string>>;

type YouTubeReadVariant = Extract<PostVariant, { platform: 'youtube' }>;

/** YouTube counts an emoji as one character, where `String.length` counts two or
 * more. */
function characters(text: string): number {
  return Array.from(text).length;
}

/** The details of a saved YouTube variant, to start an edit form from. */
export function youtubeVideoDetails(
  variant: Pick<YouTubeReadVariant, 'body' | 'settings'>,
): YouTubeVideoDetails {
  return {
    title: variant.settings.title ?? '',
    description: variant.body ?? '',
    privacy: variant.settings.privacy_status ?? null,
  };
}

/**
 * The body for `PATCH /v1/posts/{id}/variants/{variant_id}` that changes only
 * what differs between `saved` and `draft`. `null` when nothing changed, so
 * there is nothing to send.
 */
export function youtubeVideoEdit(
  saved: YouTubeVideoDetails,
  draft: YouTubeVideoDetails,
): EditPostVariantInput | null {
  const settings: NonNullable<EditPostVariantInput['settings']> = {};
  if (draft.title !== saved.title) settings.title = draft.title;
  if (draft.privacy !== null && draft.privacy !== saved.privacy) {
    settings.privacy_status = draft.privacy;
  }

  const body: EditPostVariantInput = {};
  if (draft.description !== saved.description) body.body = draft.description;
  if (Object.keys(settings).length > 0) body.settings = settings;

  return Object.keys(body).length > 0 ? body : null;
}

/**
 * The title and description problems YouTube would refuse an edit for: an
 * empty title, a title over {@link YOUTUBE_TITLE_MAX_LENGTH} characters or with
 * `<` or `>`, and a description over {@link YOUTUBE_DESCRIPTION_MAX_LENGTH}
 * characters. Empty when there are none.
 */
export function youtubeVideoProblems(
  draft: YouTubeVideoDetails,
): YouTubeVideoProblems {
  const problems: YouTubeVideoProblems = {};

  if (draft.title.trim() === '') {
    problems.title = 'Add a title.';
  } else if (characters(draft.title) > YOUTUBE_TITLE_MAX_LENGTH) {
    problems.title = `Keep the title to ${YOUTUBE_TITLE_MAX_LENGTH} characters or fewer.`;
  } else if (/[<>]/.test(draft.title)) {
    problems.title = 'YouTube titles can’t contain < or >.';
  }

  if (characters(draft.description) > YOUTUBE_DESCRIPTION_MAX_LENGTH) {
    problems.description = `Keep the description to ${YOUTUBE_DESCRIPTION_MAX_LENGTH.toLocaleString('en-US')} characters or fewer.`;
  }

  return problems;
}
