import type {
  ConnectionsConnectData,
  ConnectionsListAccountsResponse,
  ConnectionsListByProfileData,
  ConnectionsListByProfileResponse,
  ConnectionsSelectData,
  FieldError,
  MediaCreateData,
  MediaCreateResponse,
  MediaGetResponse,
  MediaListData,
  MediaListResponse,
  MediaUpdateData,
  Post,
  PostPlatform,
  PostsCreateData,
  PostsEditVariantData,
  PostsListData,
  PostsListResponse,
  PostsUpdateData,
  PostsValidateData,
  PostsValidateResponse,
  PostVariant,
  PostVariantInput,
  ProfilesCreateData,
  ProfilesListData,
  ProfilesListResponse,
  ProfilesUpdateData,
} from './client/types.gen';

/**
 * Resource and input shapes, DERIVED from the generated Hey API operation types
 * (`*Data` = request `{ body, path, query }`, `*Response` = success body). Never
 * hand-declared — there is exactly one definition of each, sourced from the
 * contract, so `pnpm generate` keeps them in lockstep with the live API.
 */

/** A page of profiles (the list envelope). */
export type ProfileList = ProfilesListResponse;

/** Query parameters for listing profiles (filters + pagination). */
export type ListProfilesQuery = NonNullable<ProfilesListData['query']>;

/** Request body to create a profile. */
export type CreateProfileInput = NonNullable<ProfilesCreateData['body']>;

/** Request body to update a profile (send only what changes). */
export type UpdateProfileInput = NonNullable<ProfilesUpdateData['body']>;

/** A page of a profile's connections. */
export type ConnectionList = ConnectionsListByProfileResponse;

/** Query filters for listing a profile's connections (status / pagination). */
export type ListConnectionsQuery = NonNullable<
  ConnectionsListByProfileData['query']
>;

/** A platform a connection can start an OAuth connect flow for. */
export type ConnectablePlatform =
  NonNullable<ConnectionsConnectData['body']>['platforms'][number];

/** Accounts discoverable on a pending connection, for the selection step. */
export type DiscoverableAccountList = ConnectionsListAccountsResponse;

/** Request body to select an account on a pending connection. */
export type SelectAccountInput = NonNullable<ConnectionsSelectData['body']>;

/** The create/update post body, derived from the contract. */
type CreatePostBody = NonNullable<PostsCreateData['body']>;

/** The X (Twitter) member of the write variant union — typed native settings
 * (`reply`, `poll`, …). Narrowed from the contract, never
 * hand-declared. */
export type XPostVariant = Extract<PostVariantInput, { platform: 'x' }>;

/** The LinkedIn member of the write variant union — typed native settings
 * (`visibility`, `article`, `poll`, `document`, `mentions`). The variant's
 * `post_type` is server-DERIVED (see {@link PostVariant}). Narrowed from the
 * contract, never hand-declared. */
export type LinkedInPostVariant = Extract<
  PostVariantInput,
  { platform: 'linkedin' }
>;

/** The TikTok member of the write variant union — typed native settings
 * (photo-only `privacy_level`, `disable_comment`/`disable_duet`/`disable_stitch`,
 * `is_branded_content`/`is_brand_organic`, `is_ai_generated`, photo/video cover).
 * Narrowed from the contract, never hand-declared — it is the compose-time shape a
 * live TikTok preview renders. */
export type TikTokPostVariant = Extract<
  PostVariantInput,
  { platform: 'tiktok' }
>;

/** The Instagram member of the write variant union — typed native settings
 * (`collaborators`, `user_tags`, `location_id`, and the reel-only
 * `share_to_feed`/`audio_name`/`cover_media_id`/`thumb_offset`). The variant's
 * `post_type` is server-DERIVED (see {@link PostVariant}). Narrowed from the
 * contract, never hand-declared — the compose-time shape an IG preview renders. */
export type InstagramPostVariant = Extract<
  PostVariantInput,
  { platform: 'instagram' }
>;

/** The YouTube member of the write variant union — typed native settings
 * (`title`, `privacy_status`, `tags`, `category_id`, `thumbnail_media_id`, the
 * made-for-kids and synthetic-media declarations); `body` is the description.
 * The `short` vs `video` shape is server-DERIVED from the video's duration and
 * size. Narrowed from the contract, never hand-declared. */
export type YouTubePostVariant = Extract<
  PostVariantInput,
  { platform: 'youtube' }
>;

/**
 * Did the post fully publish? `true` ONLY when the rollup `status` is
 * `'published'` — `partially_published` and `failed` are NOT success. The single
 * pure predicate every surface (SDK, React hook, composer) shares, so "success"
 * has exactly one definition.
 */
export const isPublished = (post: Post): boolean =>
  post.status === 'published';

/**
 * The variants that FAILED to publish, each carrying its typed {@link
 * PostVariantError}. Empty when none failed. The pure helper behind
 * `useCreatePost().failedVariants` — usable directly from a non-React caller so
 * the "which platforms failed, and why" projection has one definition.
 */
export const failedVariants = (post: Post): PostVariant[] =>
  post.variants.filter((variant) => variant.status === 'failed');

/** A page of posts (the calendar/queue list). */
export type PostList = PostsListResponse;

/** Query parameters for listing posts (filters + pagination). */
export type ListPostsQuery = NonNullable<PostsListData['query']>;

/** The full create-post request body — what `buildCreatePost` produces. */
export type CreatePostInput = CreatePostBody;

/** The update-post request body — what `buildUpdatePost` produces. */
export type UpdatePostInput = NonNullable<PostsUpdateData['body']>;

/** Request body to change a published variant on its platform
 * (`PATCH /v1/posts/{id}/variants/{variant_id}`). Send only what changes. */
export type EditPostVariantInput = NonNullable<PostsEditVariantData['body']>;

/**
 * The validate-post request body — the composition subset of the create body
 * (`profile_id` + `variants`), the `publish` mode the verdict is for (`now` or
 * `schedule`, never `draft`) and, for `schedule`, the required `schedule_at`.
 * Derived from the contract.
 */
export type ValidatePostInput = NonNullable<PostsValidateData['body']>;

/**
 * The server's publish-readiness verdict for a composed post — `{ object,
 * publishable, issues, variants }`, each variant with its derived `post_type` and
 * its limit `usage` (`{ used, max }` per limit). The SERVER is the sole authority
 * on validity and on counting; the SDK only builds the payload and relays this
 * result. Derived from the contract, never hand-declared.
 */
export type PostValidation = PostsValidateResponse;

/**
 * One problem in a `PostValidation`: the same `FieldError` shape as a 422's
 * `errors[]` item — a closed-registry `code`, the dotted `field` it applies to
 * (`variants.0.settings.title`, or `schedule_at` for the post), a developer
 * `detail`, an end-user `display_error`, and the optional `hint`/`allowed`/`got`.
 * Split `field` with `parseFieldPath`.
 */
export type ValidationIssue = FieldError;

/** The native `settings` shape for a given platform (typed per channel). */
export type SettingsFor<P extends PostPlatform> = Extract<
  PostVariantInput,
  { platform: P }
>['settings'];

/** Publish mode: `now` | `schedule` | `draft`. */
export type PublishMode = NonNullable<CreatePostBody['publish']>;

/** Customer metadata on a post (the shared scalar map). */
export type PostMetadata = NonNullable<CreatePostBody['metadata']>;

/** A media asset (image/video/gif/document) with its per-platform renditions. */
export type MediaResource = MediaGetResponse;

/** A media render target — one of the post platforms. */
export type MediaTarget = NonNullable<
  NonNullable<MediaCreateData['body']>['targets']
>[number];

/** The create-media response: the resource plus a multipart upload session. */
export type CreateMediaResult = MediaCreateResponse;

/** Request body to create a media asset. */
export type CreateMediaInput = NonNullable<MediaCreateData['body']>;

/** Request body to update a media asset (alt text / metadata / extend targets). */
export type UpdateMediaInput = NonNullable<MediaUpdateData['body']>;

/** A page of media assets (the list envelope). */
export type MediaList = MediaListResponse;

/** Query parameters for listing media (filters + pagination). */
export type ListMediaQuery = NonNullable<MediaListData['query']>;

/**
 * Customer metadata — a flat scalar map (`string | number | boolean`; ≤50 keys,
 * keys ≤40 chars, ≤500-char strings, 16 KiB serialized). The contract uses this
 * SAME shape on every stored resource (profiles / posts / media); this alias is
 * derived from the media write body as a stable representative, so it's the type
 * to annotate metadata you send — never `Record<string, unknown>`. (The three
 * resources share one structural shape in the spec; were the API ever to diverge
 * one, prefer that resource's own `*['metadata']` for it.)
 */
export type Metadata = NonNullable<CreateMediaInput['metadata']>;

/**
 * A metadata filter for list endpoints — the same scalar map, matched by exact
 * containment (multiple keys ANDed; omit for no filter). Pass the object directly
 * from the SDK/React hooks; the client URL-encodes it for the REST query.
 */
export type MetadataFilter = NonNullable<ListMediaQuery['metadata']>;
